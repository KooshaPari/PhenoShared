import Flutter
import UIKit
import Photos
import Vision
import CoreImage
import ImageIO

@main
@objc class AppDelegate: FlutterAppDelegate {
  private let channelName = "space.phenotype.pose/native"
  private let ciContext = CIContext(options: [.cacheIntermediates: false])
  private var methodChannel: FlutterMethodChannel?
  private var recapRenderer: RecapRenderer?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    let controller = window?.rootViewController as! FlutterViewController
    let channel = FlutterMethodChannel(name: channelName, binaryMessenger: controller.binaryMessenger)
    methodChannel = channel
    recapRenderer = RecapRenderer(channel: channel)
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self else { result(FlutterError(code:"APP",message:"App unavailable",details:nil)); return }
      switch call.method {
      case "cameraActive": result(true)
      case "saveMedia":
        guard let args = call.arguments as? [String:Any], let path=args["path"] as? String else {
          result(FlutterError(code:"ARG",message:"Missing path",details:nil)); return
        }
        self.saveMedia(path:path, video:(args["video"] as? Bool) ?? false, result:result)
      case "matte":
        guard let args = call.arguments as? [String:Any],
              let input=args["input"] as? String, let output=args["output"] as? String else {
          result(FlutterError(code:"ARG",message:"Missing matte path",details:nil)); return
        }
        self.qualityMatte(input:input, output:output, result:result)
      case "poseImage":
        guard let args = call.arguments as? [String:Any], let input=args["input"] as? String else {
          result(FlutterError(code:"ARG",message:"Missing pose image path",details:nil)); return
        }
        self.bodyPose(input:input, result:result)
      case "recap":
        guard let args=call.arguments as? [String:Any] else {
          result(FlutterError(code:"ARG",message:"Missing recap arguments",details:nil)); return
        }
        self.recapRenderer?.render(args, reply: result)
      case "cancelRecap":
        self.recapRenderer?.cancel(); result(true)
      default: result(FlutterMethodNotImplemented)
      }
    }
    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  private func bodyPose(input:String, result:@escaping FlutterResult) {
    DispatchQueue.global(qos:.userInitiated).async {
      do {
        let request = VNDetectHumanBodyPoseRequest()
        let handler = try self.orientedVisionHandler(input)
        try handler.perform([request])
        guard let observation = request.results?.first else {
          DispatchQueue.main.async { result([String:Any]()) }
          return
        }
        let points = try observation.recognizedPoints(.all)
        let wanted:[(String,VNHumanBodyPoseObservation.JointName)] = [
          ("nose",.nose),
          ("leftShoulder",.leftShoulder),("rightShoulder",.rightShoulder),
          ("leftElbow",.leftElbow),("rightElbow",.rightElbow),
          ("leftWrist",.leftWrist),("rightWrist",.rightWrist),
          ("leftHip",.leftHip),("rightHip",.rightHip),
          ("leftKnee",.leftKnee),("rightKnee",.rightKnee),
          ("leftAnkle",.leftAnkle),("rightAnkle",.rightAnkle)
        ]
        var output=[String:[String:Double]]()
        for (name,joint) in wanted {
          guard let point=points[joint], point.confidence > 0 else { continue }
          output[name]=[
            "x":Double(point.location.x),
            "y":Double(1-point.location.y),
            "z":0,
            "confidence":Double(point.confidence)
          ]
        }
        DispatchQueue.main.async { result(output) }
      } catch {
        DispatchQueue.main.async { result(FlutterError(code:"POSE",message:error.localizedDescription,details:nil)) }
      }
    }
  }

  private func qualityMatte(input:String, output:String, result:@escaping FlutterResult) {
    let source=URL(fileURLWithPath:input).standardizedFileURL.resolvingSymlinksInPath()
    let destination=URL(fileURLWithPath:output).standardizedFileURL.resolvingSymlinksInPath()
    guard source != destination else {
      result(FlutterError(code:"MATTE",message:"Mask output cannot replace the original image.",details:nil)); return
    }
    DispatchQueue.global(qos:.userInitiated).async {
      do {
        let request = VNGeneratePersonSegmentationRequest()
        request.qualityLevel = .accurate
        request.outputPixelFormat = kCVPixelFormatType_OneComponent8
        let handler = try self.orientedVisionHandler(input)
        try handler.perform([request])
        guard let pixel = request.results?.first?.pixelBuffer else {
          throw NSError(domain:"PoseRoulette",code:1,userInfo:[NSLocalizedDescriptionKey:"Vision found no person mask"])
        }
        var mask = CIImage(cvPixelBuffer: pixel)
        if let filter = CIFilter(name:"CIMaskToAlpha") {
          filter.setValue(mask, forKey:kCIInputImageKey)
          if let out = filter.outputImage { mask = out }
        }
        guard let cg = self.ciContext.createCGImage(mask, from: mask.extent),
              let data = UIImage(cgImage:cg).pngData() else {
          throw NSError(domain:"PoseRoulette",code:2,userInfo:[NSLocalizedDescriptionKey:"Could not encode Vision mask"])
        }
        try data.write(to:URL(fileURLWithPath:output),options:.atomic)
        DispatchQueue.main.async { result(output) }
      } catch {
        DispatchQueue.main.async { result(FlutterError(code:"MATTE",message:error.localizedDescription,details:nil)) }
      }
    }
  }

  private func saveMedia(path:String, video:Bool, result:@escaping FlutterResult) {
    let url=URL(fileURLWithPath:path)
    guard FileManager.default.isReadableFile(atPath:path) else {
      result(FlutterError(code:"SAVE",message:"The media file is unavailable.",details:nil)); return
    }
    PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
      guard status == .authorized || status == .limited else {
        DispatchQueue.main.async {
          result(FlutterError(code:"PHOTO_PERMISSION",message:"Photo-library add permission was not granted.",details:nil))
        }
        return
      }
      PHPhotoLibrary.shared().performChanges({
        let request=PHAssetCreationRequest.forAsset()
        request.addResource(with:video ? .video : .photo,fileURL:url,options:nil)
      }) { ok,error in
        DispatchQueue.main.async {
          if ok { result(true) }
          else { result(FlutterError(code:"SAVE",message:error?.localizedDescription ?? "Save failed",details:nil)) }
        }
      }
    }
  }

  private func orientedVisionHandler(_ path:String) throws -> VNImageRequestHandler {
    guard let source=CGImageSourceCreateWithURL(URL(fileURLWithPath:path) as CFURL,nil),
          let image=CGImageSourceCreateImageAtIndex(source,0,nil) else {
      throw NSError(domain:"PoseRoulette",code:3,userInfo:[NSLocalizedDescriptionKey:"Could not decode the source image"])
    }
    let properties=CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any]
    let raw=(properties?[kCGImagePropertyOrientation] as? NSNumber)?.uint32Value ?? 1
    let orientation=CGImagePropertyOrientation(rawValue:raw) ?? .up
    return VNImageRequestHandler(cgImage:image,orientation:orientation,options:[:])
  }
}

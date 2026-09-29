import Flutter
import UIKit
import Photos

@main
@objc class AppDelegate: FlutterAppDelegate {
  private let channelName = "space.phenotype.pose/native"

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    let controller = window?.rootViewController as! FlutterViewController
    let channel = FlutterMethodChannel(name: channelName, binaryMessenger: controller.binaryMessenger)
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self else { result(FlutterError(code:"APP",message:"App unavailable",details:nil)); return }
      switch call.method {
      case "cameraActive": result(true)
      case "saveMedia":
        guard let args = call.arguments as? [String:Any], let path=args["path"] as? String else {
          result(FlutterError(code:"ARG",message:"Missing path",details:nil)); return
        }
        let video=(args["video"] as? Bool) ?? false
        self.saveMedia(path:path, video:video, result:result)
      case "matte":
        result(FlutterError(code:"MATTE_PENDING",message:"Native quality matte is not initialized in this build.",details:nil))
      case "recap":
        result(FlutterError(code:"RECAP_PENDING",message:"Native recap encoder is not initialized in this build.",details:nil))
      case "cancelRecap": result(true)
      default: result(FlutterMethodNotImplemented)
      }
    }
    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  private func saveMedia(path:String, video:Bool, result:@escaping FlutterResult) {
    PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
      guard status == .authorized || status == .limited else {
        result(FlutterError(code:"PHOTO_PERMISSION",message:"Photo-library add permission was not granted.",details:nil)); return
      }
      PHPhotoLibrary.shared().performChanges({
        if video { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: URL(fileURLWithPath:path)) }
        else { PHAssetChangeRequest.creationRequestForAssetFromImage(atFileURL: URL(fileURLWithPath:path)) }
      }) { ok,error in
        if ok { result(true) }
        else { result(FlutterError(code:"SAVE",message:error?.localizedDescription ?? "Save failed",details:nil)) }
      }
    }
  }
}

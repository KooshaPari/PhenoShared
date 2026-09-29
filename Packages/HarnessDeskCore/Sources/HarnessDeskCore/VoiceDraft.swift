import AVFoundation
import Foundation
import Observation
import Speech
import SwiftUI

@available(macOS 26.0, iOS 26.0, *)
@MainActor
@Observable
public final class VoiceDraftModel {
    public var text = ""
    public private(set) var recording = false
    public private(set) var downloading = false
    public private(set) var needsModel = false
    public private(set) var status = "Speech stays on this device."
    private var engine: AVAudioEngine?
    private var analyzer: SpeechAnalyzer?
    private var input: AsyncStream<AnalyzerInput>.Continuation?
    private var analysisTask: Task<Void, Never>?
    private var resultsTask: Task<Void, Never>?
    private var interruption: NSObjectProtocol?
    private var finalized: [Double: String] = [:]

    public init() {}

    private func transcriber() async throws -> SpeechTranscriber {
        guard SpeechTranscriber.isAvailable,
              let locale = await SpeechTranscriber.supportedLocale(equivalentTo: .current) else {
            throw BridgeClientError.invalidResponse("On-device speech is unavailable for this device or locale.")
        }
        return SpeechTranscriber(locale: locale, preset: .progressiveTranscription)
    }

    public func installModel() async {
        guard !downloading else { return }
        downloading = true
        defer { downloading = false }
        do {
            let transcriber = try await transcriber()
            if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
                status = "Downloading on-device speech assets"
                try await request.downloadAndInstall()
            }
            needsModel = false
            status = "Speech assets are ready."
        } catch { status = error.localizedDescription }
    }

    public func start() async {
        guard !recording, engine == nil else { return }
        do {
            let transcriber = try await transcriber()
            guard await AssetInventory.status(forModules: [transcriber]) == .installed else {
                needsModel = true
                status = "Install the on-device speech assets before recording."
                return
            }
            guard await AVCaptureDevice.requestAccess(for: .audio) else {
                status = "Microphone access was denied. You can enable it in system settings."
                return
            }
            #if os(iOS)
            try AVAudioSession.sharedInstance().setCategory(.record, mode: .measurement)
            try AVAudioSession.sharedInstance().setActive(true)
            #endif
            let engine = AVAudioEngine()
            let native = engine.inputNode.outputFormat(forBus: 0)
            guard native.sampleRate > 0, native.channelCount > 0,
                  let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber], considering: native),
                  let converter = AVAudioConverter(from: native, to: format) else {
                throw BridgeClientError.invalidResponse("No compatible microphone audio format is available.")
            }
            let analyzer = SpeechAnalyzer(modules: [transcriber])
            try await analyzer.prepareToAnalyze(in: format)
            let (stream, continuation) = AsyncStream.makeStream(of: AnalyzerInput.self, bufferingPolicy: .bufferingNewest(32))
            self.engine = engine
            self.analyzer = analyzer
            input = continuation
            finalized = [:]
            text = ""
            resultsTask = Task { [weak self] in
                do {
                    for try await result in transcriber.results {
                        let spoken = String(result.text.characters)
                        guard let self else { return }
                        if result.isFinal {
                            self.finalized[result.range.start.seconds] = spoken
                            self.text = self.finalized.sorted { $0.key < $1.key }.map(\.value).joined(separator: " ")
                        } else {
                            self.text = (self.finalized.sorted { $0.key < $1.key }.map(\.value) + [spoken]).joined(separator: " ")
                        }
                    }
                } catch { self?.status = error.localizedDescription }
            }
            analysisTask = Task { [weak self] in
                do { try await analyzer.start(inputSequence: stream) }
                catch { self?.status = error.localizedDescription; await self?.stop() }
            }
            engine.inputNode.installTap(onBus: 0, bufferSize: 1024, format: native) { [weak self] buffer, _ in
                let capacity = AVAudioFrameCount(Double(buffer.frameLength) * format.sampleRate / native.sampleRate) + 32
                guard let converted = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity) else { return }
                var supplied = false
                var failure: NSError?
                let outcome = converter.convert(to: converted, error: &failure) { _, state in
                    if supplied { state.pointee = .noDataNow; return nil }
                    supplied = true
                    state.pointee = .haveData
                    return buffer
                }
                if outcome == .error || failure != nil {
                    Task { @MainActor in self?.status = "Audio conversion failed."; await self?.stop() }
                    return
                }
                if converted.frameLength > 0,
                   case .dropped = continuation.yield(AnalyzerInput(buffer: converted)) {
                    Task { @MainActor in self?.status = "Audio processing fell behind; recording stopped."; await self?.stop() }
                }
            }
            interruption = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
                Task { @MainActor in self?.status = "Microphone configuration changed; recording stopped."; await self?.stop() }
            }
            engine.prepare()
            try engine.start()
            recording = true
            status = "Recording locally"
        } catch {
            status = error.localizedDescription
            await stop()
        }
    }

    public func stop() async {
        let wasRecording = recording
        recording = false
        engine?.stop()
        engine?.inputNode.removeTap(onBus: 0)
        engine = nil
        input?.finish()
        input = nil
        if let interruption { NotificationCenter.default.removeObserver(interruption) }
        interruption = nil
        if let analyzer {
            do { try await analyzer.finalizeAndFinishThroughEndOfInput() }
            catch { status = error.localizedDescription }
        }
        analyzer = nil
        analysisTask?.cancel()
        analysisTask = nil
        resultsTask?.cancel()
        resultsTask = nil
        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        #endif
        if wasRecording && status == "Recording locally" { status = "Review your draft before inserting it." }
    }
}

@available(macOS 26.0, iOS 26.0, *)
public struct VoiceDraftView: View {
    @State private var model = VoiceDraftModel()
    public let insert: (String) -> Void

    public var body: some View {
        DisclosureGroup("Local voice draft") {
            VStack(alignment: .leading) {
                Text(model.status).font(.caption).foregroundStyle(.secondary)
                if model.needsModel {
                    Button("Download on-device speech assets") { Task { await model.installModel() } }
                        .disabled(model.downloading)
                }
                if model.recording {
                    Button("Stop recording") { Task { await model.stop() } }
                } else {
                    Button("Record") { Task { await model.start() } }.disabled(model.downloading)
                }
                if !model.text.isEmpty {
                    TextEditor(text: $model.text).frame(height: 100).disabled(model.recording)
                    Button("Insert into prompt") { insert(model.text); model.text = "" }
                        .disabled(model.recording)
                }
            }
        }
        .onDisappear { Task { await model.stop() } }
    }
}

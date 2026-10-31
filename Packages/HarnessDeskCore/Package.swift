// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "HarnessDeskCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "HarnessDeskCore", targets: ["HarnessDeskCore"])],
    dependencies: [
        .package(url: "https://github.com/migueldeicaza/SwiftTerm.git", exact: "1.11.2")
    ],
    targets: [
        .target(
            name: "HarnessDeskCore",
            dependencies: [.product(name: "SwiftTerm", package: "SwiftTerm")],
            resources: [.process("Fixtures")]
        ),
        .testTarget(name: "HarnessDeskCoreTests", dependencies: ["HarnessDeskCore"])
    ]
)

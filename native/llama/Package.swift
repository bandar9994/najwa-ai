// swift-tools-version: 5.9
// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE).

import PackageDescription

let package = Package(
    name: "BalimdaLlama",
    platforms: [.iOS(.v15)],
    products: [
        .library(
            name: "BalimdaLlama",
            targets: ["LlamaPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")
    ],
    targets: [
        // llama.cpp's own build for Apple devices (Metal GPU), same release as Android.
        .binaryTarget(
            name: "llama",
            url: "https://github.com/ggml-org/llama.cpp/releases/download/b12600/llama-b12600-xcframework.zip",
            checksum: "a4b6dd9aeb426491f5569be9e27989b9f653be7bbbb6f026f028551088b58877"),
        // The engine shared with Android (chat template, fitting the chat, KV cache reuse).
        .target(
            name: "BalimdaEngine",
            dependencies: ["llama"],
            path: "engine",
            publicHeadersPath: "include",
            linkerSettings: [.linkedLibrary("c++")]),
        .target(
            name: "LlamaPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                "BalimdaEngine"
            ],
            path: "ios/Sources/LlamaPlugin")
    ],
    cxxLanguageStandard: .cxx17
)

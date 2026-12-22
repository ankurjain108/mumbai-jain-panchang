import UIKit

@MainActor
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene,
               willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        // The Main storyboard is declared in UIApplicationSceneManifest.
        // UIKit creates the window and root view controller from that storyboard.
        guard scene is UIWindowScene else { return }
    }
}

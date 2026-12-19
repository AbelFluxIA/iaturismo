import UIKit
import Capacitor

// A página do app (Capacitor) com os plugins próprios da Sol no iPhone.
// É a tela que a SolViewController (AppDelegate.swift) coloca dentro da área segura.
class SolPonteViewController: CAPBridgeViewController {

    override func capacitorDidLoad() {
        // Plugin próprio: widgets da Sol na tela inicial (ver SolWidgetPlugin)
        bridge?.registerPluginInstance(SolWidgetPlugin())
    }
}

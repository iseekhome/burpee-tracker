package io.github.iseekhome.burpees;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveFilePlugin.class);
        super.onCreate(savedInstanceState);
        // Die App ist immer dunkel, also helle Symbole in Status- und Navigationsleiste, auch wenn das Handy im hellen Modus ist
        SystemBarStyle dark = SystemBarStyle.dark(Color.TRANSPARENT);
        EdgeToEdge.enable(this, dark, dark);
    }
}

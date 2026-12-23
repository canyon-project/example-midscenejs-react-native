package com.canyonjs.nativecoverage;

import com.facebook.react.BaseReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.model.ReactModuleInfo;
import com.facebook.react.module.model.ReactModuleInfoProvider;
import java.util.Collections;

public class CanyonNativeCoveragePackage extends BaseReactPackage {
  @Override
  public NativeModule getModule(String name, ReactApplicationContext context) {
    return NativeCanyonNativeCoverageSpec.NAME.equals(name)
        ? new CanyonNativeCoverageModule(context)
        : null;
  }

  @Override
  public ReactModuleInfoProvider getReactModuleInfoProvider() {
    return () ->
        Collections.singletonMap(
            NativeCanyonNativeCoverageSpec.NAME,
            new ReactModuleInfo(
                NativeCanyonNativeCoverageSpec.NAME,
                CanyonNativeCoverageModule.class.getName(),
                false,
                false,
                false,
                true));
  }
}

import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

export interface Spec extends TurboModule {
  readRequest(): Promise<string>;
  writeReady(json: string): Promise<boolean>;
  writeSnapshot(name: string, json: string): Promise<boolean>;
}

export default TurboModuleRegistry.get<Spec>("CanyonNativeCoverage");

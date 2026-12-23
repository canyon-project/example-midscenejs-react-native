export type HomeStackParamList = {
  MediaList: undefined;
  MediaDetail: { id: string };
};

export type PlaygroundStackParamList = {
  Plaza: undefined;
  StackDemo: undefined;
};

export type SettingsStackParamList = {
  SettingsHome: undefined;
  SettingsDetail: { title: string; body: string };
};

export type RootTabParamList = {
  Home: undefined;
  Playground: undefined;
  Settings: undefined;
};

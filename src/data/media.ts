export type MediaKind = "video" | "audio" | "image";

export type MediaItem = {
  id: string;
  title: string;
  kind: MediaKind;
  author: string;
  duration: string;
  summary: string;
};

export const KIND_LABEL: Record<MediaKind, string> = {
  video: "视频",
  audio: "音频",
  image: "图片",
};

export const MEDIA: MediaItem[] = [
  {
    id: "ridge-morning",
    title: "山间清晨",
    kind: "video",
    author: "林夏",
    duration: "12:04",
    summary: "雾气还没散开的山路，镜头跟着脚步从村口走到溪边。",
  },
  {
    id: "city-night",
    title: "城市夜航",
    kind: "video",
    author: "周予",
    duration: "08:41",
    summary: "从江面看对岸的灯，车流被拉成一条慢慢移动的光。",
  },
  {
    id: "rain-notes",
    title: "雨声备忘",
    kind: "audio",
    author: "声场",
    duration: "24:18",
    summary: "窗檐、树叶和远处的车声叠在一起，适合放着做事。",
  },
  {
    id: "piano-sketch",
    title: "钢琴小品",
    kind: "audio",
    author: "陈澄",
    duration: "03:56",
    summary: "一段没有标题的练习，左手很稳，右手偶尔停一下。",
  },
  {
    id: "long-exposure",
    title: "海边长曝光",
    kind: "image",
    author: "阿禾",
    duration: "1 张",
    summary: "快门开了三十秒，浪被抹平，只剩下礁石的轮廓。",
  },
  {
    id: "old-window",
    title: "旧城窗台",
    kind: "image",
    author: "南风",
    duration: "6 张",
    summary: "同一扇窗在不同时辰的六张照片，光从暖变冷。",
  },
  {
    id: "rehearsal",
    title: "排练室",
    kind: "video",
    author: "星期一乐队",
    duration: "46:02",
    summary: "完整记下一次排练，包括走调、重来和最后一遍。",
  },
  {
    id: "bedtime",
    title: "睡前朗读",
    kind: "audio",
    author: "晚钟",
    duration: "18:33",
    summary: "短篇的前两节，声音压得很低，句子之间留了空白。",
  },
];

export function mediaById(id: string): MediaItem | undefined {
  return MEDIA.find((item) => item.id === id);
}

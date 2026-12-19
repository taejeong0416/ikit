type ClipAssets = { video: number; thumbs: number[] };

// 장면 이미지는 0.5, 1.5, 2.5, 3.5, 4.5초 순서
export const sampleClips: Record<string, ClipAssets> = {
  'video/sample/clip1.mp4': {
    video: require('../../assets/video/sample/clip1.mp4'),
    thumbs: [
      require('../../assets/video/sample/thumbs/clip1-0.jpg'),
      require('../../assets/video/sample/thumbs/clip1-1.jpg'),
      require('../../assets/video/sample/thumbs/clip1-2.jpg'),
      require('../../assets/video/sample/thumbs/clip1-3.jpg'),
      require('../../assets/video/sample/thumbs/clip1-4.jpg'),
    ],
  },
  'video/sample/clip2.mp4': {
    video: require('../../assets/video/sample/clip2.mp4'),
    thumbs: [
      require('../../assets/video/sample/thumbs/clip2-0.jpg'),
      require('../../assets/video/sample/thumbs/clip2-1.jpg'),
      require('../../assets/video/sample/thumbs/clip2-2.jpg'),
      require('../../assets/video/sample/thumbs/clip2-3.jpg'),
      require('../../assets/video/sample/thumbs/clip2-4.jpg'),
    ],
  },
  'video/sample/clip3.mp4': {
    video: require('../../assets/video/sample/clip3.mp4'),
    thumbs: [
      require('../../assets/video/sample/thumbs/clip3-0.jpg'),
      require('../../assets/video/sample/thumbs/clip3-1.jpg'),
      require('../../assets/video/sample/thumbs/clip3-2.jpg'),
      require('../../assets/video/sample/thumbs/clip3-3.jpg'),
      require('../../assets/video/sample/thumbs/clip3-4.jpg'),
    ],
  },
  'video/clip1.mp4': {
    video: require('../../assets/video/clip1.mp4'),
    thumbs: [
      require('../../assets/video/thumbs/clip1-0.jpg'),
      require('../../assets/video/thumbs/clip1-1.jpg'),
      require('../../assets/video/thumbs/clip1-2.jpg'),
      require('../../assets/video/thumbs/clip1-3.jpg'),
      require('../../assets/video/thumbs/clip1-4.jpg'),
    ],
  },
  'video/clip2.mp4': {
    video: require('../../assets/video/clip2.mp4'),
    thumbs: [
      require('../../assets/video/thumbs/clip2-0.jpg'),
      require('../../assets/video/thumbs/clip2-1.jpg'),
      require('../../assets/video/thumbs/clip2-2.jpg'),
      require('../../assets/video/thumbs/clip2-3.jpg'),
      require('../../assets/video/thumbs/clip2-4.jpg'),
    ],
  },
  'video/clip3.mp4': {
    video: require('../../assets/video/clip3.mp4'),
    thumbs: [
      require('../../assets/video/thumbs/clip3-0.jpg'),
      require('../../assets/video/thumbs/clip3-1.jpg'),
      require('../../assets/video/thumbs/clip3-2.jpg'),
      require('../../assets/video/thumbs/clip3-3.jpg'),
      require('../../assets/video/thumbs/clip3-4.jpg'),
    ],
  },
};

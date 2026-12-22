// 앱에 든 사진은 번호로, 기기에 저장한 사진은 주소로 적는다
export type Cover = string | number;

// 예시 릴스의 사진
export const COVERS: Record<string, number> = {
  tint: require('../../assets/example/tint.jpg'),
  knit: require('../../assets/example/knit.jpg'),
  coat: require('../../assets/example/coat.jpg'),
  cushion: require('../../assets/example/cushion.jpg'),
  bare: require('../../assets/example/bare.jpg'),
  waist: require('../../assets/example/waist.jpg'),
  palette: require('../../assets/example/palette.jpg'),
  bag: require('../../assets/example/bag.jpg'),
  mascara: require('../../assets/example/mascara.jpg'),
  fitting: require('../../assets/example/fitting.jpg'),
  blusher: require('../../assets/example/blusher.jpg'),
  closet: require('../../assets/example/closet.jpg'),
};

// 비서가 권하는 주제의 사진
export const TOPIC_COVERS: Record<string, number> = {
  '3분 데일리 메이크업': COVERS.cushion,
  '팔레트 발색 비교': COVERS.palette,
  '블러셔 하나만 쓰기': COVERS.blusher,
  '니트 하나로 두 번 입기': COVERS.knit,
  '청바지 밑단 줄이기': COVERS.waist,
  '화장대 정리': COVERS.mascara,
};

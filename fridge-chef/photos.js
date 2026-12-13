/* 브라우저에서는 전역 FRIDGE_PHOTOS, 서버(node)에서는 require로 읽는다. */
var FRIDGE_PHOTOS = [
 {
  "id": "budae-jjigae",
  "name": "부대찌개",
  "file": "budae-jjigae.jpg",
  "credit": "by stuart_spivack (flickr)",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_stew-Budae_jjigae-01.jpg"
 },
 {
  "id": "doenjang-jjigae",
  "name": "된장찌개",
  "file": "doenjang-jjigae.jpg",
  "credit": "이동원",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Doenjang-jjigae_4.jpg"
 },
 {
  "id": "kimchi-jjigae",
  "name": "김치찌개",
  "file": "kimchi-jjigae.jpg",
  "credit": "by avlxyz",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean.cuisine-Kimchi_jjigae-01.jpg"
 },
 {
  "id": "miyeok-guk",
  "name": "미역국",
  "file": "miyeok-guk.jpg",
  "credit": "User:Feth",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korea.food-Miyeok.guk-01.jpg"
 },
 {
  "id": "sundubu-jjigae",
  "name": "순두부찌개",
  "file": "sundubu-jjigae.jpg",
  "credit": "by titanium22",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_stew-Sundubu_jjigae-05.jpg"
 },
 {
  "id": "tteokguk",
  "name": "떡국",
  "file": "tteokguk.jpg",
  "credit": "한국교육방송공사",
  "license": "CC BY 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Tteokguk_(rice_cake_soup)_02.jpg"
 },
 {
  "id": "kongnamul-guk",
  "name": "콩나물국",
  "file": "kongnamul-guk.jpg",
  "credit": "by denver935",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_soup-Kongnamul_guk-01.jpg"
 },
 {
  "id": "samgyetang",
  "name": "삼계탕",
  "file": "samgyetang.jpg",
  "credit": "wizdata",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Samgye-tang_2.jpg"
 },
 {
  "id": "yukgaejang",
  "name": "육개장",
  "file": "yukgaejang.jpg",
  "credit": "live",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_soup-Yukgaejang-01.jpg"
 },
 {
  "id": "bibimbap",
  "name": "비빔밥",
  "file": "bibimbap.jpg",
  "credit": "Chloe Lim",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Bibimbap_6.jpg"
 },
 {
  "id": "kimchi-bokkeumbap",
  "name": "김치볶음밥",
  "file": "kimchi-bokkeumbap.jpg",
  "credit": "Andy Li",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Kimchi-bokkeum-bap_(Kimchi_fried_rice)_-_Kogi_2023-09-11.jpg"
 },
 {
  "id": "gimbap",
  "name": "김밥",
  "file": "gimbap.jpg",
  "credit": "changupn",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Gimbap_(pixabay).jpg"
 },
 {
  "id": "japchae",
  "name": "잡채",
  "file": "japchae.jpg",
  "credit": "Ibrahim Husain Meraj",
  "license": "CC BY-SA 3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Homemade_Japchae,_Dhaka_03.jpg"
 },
 {
  "id": "tteokbokki",
  "name": "떡볶이",
  "file": "tteokbokki.jpg",
  "credit": "by jetalone (flickr)",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean.snacks-Tteokbokki-08.jpg"
 },
 {
  "id": "bulgogi",
  "name": "불고기",
  "file": "bulgogi.jpg",
  "credit": "Debbie Tingzon",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Bulgogi_3.jpg"
 },
 {
  "id": "jeyuk-bokkeum",
  "name": "제육볶음",
  "file": "jeyuk-bokkeum.jpg",
  "credit": "Charles Haynes",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Jeyuk-bokkeum_1.jpg"
 },
 {
  "id": "dakgalbi",
  "name": "닭갈비",
  "file": "dakgalbi.jpg",
  "credit": "Sgroey",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Cooking_Dak-galbi_in_Seoul_Korea.jpg"
 },
 {
  "id": "galbi-jjim",
  "name": "갈비찜",
  "file": "galbi-jjim.jpg",
  "credit": "Chun Yip So",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Galbi-jjim_2.jpg"
 },
 {
  "id": "samgyeopsal",
  "name": "삼겹살구이",
  "file": "samgyeopsal.jpg",
  "credit": "by hellochris",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean.cuisine-Samgyeopsal-01.jpg"
 },
 {
  "id": "dak-bokkeum-tang",
  "name": "닭볶음탕",
  "file": "dak-bokkeum-tang.jpg",
  "credit": "stuart_spivack (a flickr user)",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean.food-Dakbokemtang-01.jpg"
 },
 {
  "id": "gyeran-mari",
  "name": "계란말이",
  "file": "gyeran-mari.jpg",
  "credit": "Hyeon-Jeong Suk",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Gyeran-mari.jpg"
 },
 {
  "id": "gyeran-jjim",
  "name": "계란찜",
  "file": "gyeran-jjim.jpg",
  "credit": "lazy fri13th",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Myeongnan-gyeran-jjim.jpg"
 },
 {
  "id": "pajeon",
  "name": "파전",
  "file": "pajeon.jpg",
  "credit": "Andy Li",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Pajeon_(spring_onion_pancake)_-_Kogi,_Brighton.jpg"
 },
 {
  "id": "kimchi-jeon",
  "name": "김치전",
  "file": "kimchi-jeon.jpg",
  "credit": "Guilhem Vellut from Paris, France",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Kimchi_Jeon,_L%27Arbre_de_Sel,_Montparnasse,_Paris_001.jpg"
 },
 {
  "id": "gamja-jeon",
  "name": "감자전",
  "file": "gamja-jeon.jpg",
  "credit": "향긋한 커피매니아",
  "license": "CC BY 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Gamja-jeon_1.jpg"
 },
 {
  "id": "hobak-jeon",
  "name": "호박전",
  "file": "hobak-jeon.jpg",
  "credit": "hyun chun kim",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Hobak-jeon.jpg"
 },
 {
  "id": "dubu-jorim",
  "name": "두부조림",
  "file": "dubu-jorim.jpg",
  "credit": "lazy fri13th",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Dubu-mu-jorim_1.jpg"
 },
 {
  "id": "dubu-kimchi",
  "name": "두부김치",
  "file": "dubu-kimchi.jpg",
  "credit": "Chloe Lim",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Dubu-kimchi.jpg"
 },
 {
  "id": "naengmyeon",
  "name": "냉면",
  "file": "naengmyeon.jpg",
  "credit": "chomjong",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Mul-naengmyeon_3.jpg"
 },
 {
  "id": "kalguksu",
  "name": "칼국수",
  "file": "kalguksu.jpg",
  "credit": "chomjong",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Bajirak-kal-guksu_1.jpg"
 },
 {
  "id": "janchi-guksu",
  "name": "잔치국수",
  "file": "janchi-guksu.jpg",
  "credit": "Chloe Lim",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Janchi-guksu_2.jpg"
 },
 {
  "id": "bibim-guksu",
  "name": "비빔국수",
  "file": "bibim-guksu.jpg",
  "credit": "T.Tseng",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Kimchi-bibim-guksu_with_samgyeopsal.jpg"
 },
 {
  "id": "sujebi",
  "name": "수제비",
  "file": "sujebi.jpg",
  "credit": "Kinkreet",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Kaljebi.jpg"
 },
 {
  "id": "jjajangmyeon",
  "name": "짜장면",
  "file": "jjajangmyeon.jpg",
  "credit": "Emanuele Oddo",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Jajangmyeon_-_2019_-_Emanuele_Oddo.jpg"
 },
 {
  "id": "mandu",
  "name": "만두",
  "file": "mandu.jpg",
  "credit": "SarKaLay စာကလေး",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Pan_dumplings.jpg"
 },
 {
  "id": "juk",
  "name": "죽",
  "file": "juk.jpg",
  "credit": "Satomi Abe",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_cuisine-Juk-01.jpg"
 },
 {
  "id": "omurice",
  "name": "오므라이스",
  "file": "omurice.jpg",
  "credit": "Kanesue",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Omurice_by_Taimeiken.jpg"
 },
 {
  "id": "donkatsu",
  "name": "돈가스",
  "file": "donkatsu.jpg",
  "credit": "Minseong Kim",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Tonkatsu_of_Kimukatsu.jpg"
 },
 {
  "id": "godeungeo-gui",
  "name": "고등어구이",
  "file": "godeungeo-gui.jpg",
  "credit": "Daniel Moskowitz",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Godeungeo-gui.jpg"
 },
 {
  "id": "eomuk-bokkeum",
  "name": "어묵볶음",
  "file": "eomuk-bokkeum.jpg",
  "credit": "Charles Haynes",
  "license": "CC BY-SA 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Eomuk-bokkeum_1.jpg"
 },
 {
  "id": "gamja-jorim",
  "name": "감자조림",
  "file": "gamja-jorim.jpg",
  "credit": "P1898",
  "license": "CC BY 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Gamja_jorim_Korean.jpg"
 },
 {
  "id": "tomato-pasta",
  "name": "토마토 파스타",
  "file": "tomato-pasta.jpg",
  "credit": "jeffreyw",
  "license": "CC BY 2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Spaghetti_and_meatballs_1.jpg"
 },
 {
  "id": "french-toast",
  "name": "프렌치토스트",
  "file": "french-toast.jpg",
  "credit": "Ocdp",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:French_toast_001.jpg"
 },
 {
  "id": "scrambled-eggs",
  "name": "스크램블드에그",
  "file": "scrambled-eggs.jpg",
  "credit": "Takeaway",
  "license": "CC BY-SA 3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Scrambed_eggs.jpg"
 },
 {
  "id": "fried-egg-toast",
  "name": "계란 토스트",
  "file": "fried-egg-toast.jpg",
  "credit": "Daderot",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Fried_egg_on_minced_beef_on_sourdough_toast_-_Auckland,_New_Zealand.jpg"
 },
 {
  "id": "sandwich",
  "name": "샌드위치",
  "file": "sandwich.jpg",
  "credit": "Revital Salomon",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Sandwich_on_a_cutting_board.jpg"
 },
 {
  "id": "steak",
  "name": "스테이크",
  "file": "steak.jpg",
  "credit": "Brassluff",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Roast_steak_and_Rice_on_the_Plate.jpg"
 },
 {
  "id": "vegetable-stir-fry",
  "name": "채소볶음",
  "file": "vegetable-stir-fry.jpg",
  "credit": "CNEcija12345",
  "license": "CC BY-SA 4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Stir_fried_mixed_vegetables.jpg"
 },
 {
  "id": "miso-soup",
  "name": "된장국",
  "file": "miso-soup.jpg",
  "credit": "Ocdp",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Miso_Soup_001.jpg"
 },
 {
  "id": "fried-chicken",
  "name": "치킨",
  "file": "fried-chicken.jpg",
  "credit": "Startandstar",
  "license": "CC0",
  "source": "https://commons.wikimedia.org/wiki/File:Korean_fried_chicken_240206.jpg"
 }
];
if (typeof module !== 'undefined' && module.exports) module.exports = FRIDGE_PHOTOS;

// Short course prompts and contrasts, written for MEDLEX. Keys refer to existing word IDs.
const associations = [
  { title: '肩后区的两个孔', cue: '先认小圆肌和大圆肌的位置，再沿肱三头肌长头区分两孔。答题时把边界和穿行物各说一遍。', rows: [
    ['triangular space', '内侧间隙，旋肩胛血管通过。'], ['quadrangular space', '外侧间隙，腋神经和旋肱后血管通过。'],
    ['axillary nerve', '经四边孔绕向肱骨外科颈，支配三角肌等。'], ['posterior circumflex humeral artery', '与腋神经同行。']] },
  { title: '肩袖四肌', cue: '看标本先找肩胛冈，再辨冈上、冈下和肩胛下；连同小圆肌共同稳定肱骨头。', rows: [
    ['rotator cuff', '四条肌腱围护肩关节。'], ['supraspinatus', '在冈上窝，参与起始外展。'],
    ['infraspinatus', '位于冈下窝，参与外旋。'], ['teres minor', '邻大圆肌上方，参与外旋。'], ['subscapularis', '在肩胛骨肋面，参与内旋。']] },
  { title: '上肢常考神经', cue: '用走行标志反推神经：肱骨外科颈、肱骨后面、腕管和内上髁后方各对应什么？', rows: [
    ['axillary nerve', '四边孔与肱骨外科颈。'], ['radial nerve', '肱骨后面的桡神经沟。'],
    ['median nerve', '经腕管入手掌。'], ['ulnar nerve', '经肱骨内上髁后方。'], ['carpal tunnel', '屈肌支持带深面，通行正中神经及指屈肌腱。']] },
  { title: '股三角、股鞘和股管', cue: '从股三角外侧向内侧回忆股神经、股动脉、股静脉和股管。标本上沿股静脉向内便能定位股管。', rows: [
    ['femoral triangle', '腹股沟韧带、缝匠肌和长收肌围成的区域。'], ['femoral sheath', '筋膜鞘，有动脉格、静脉格和内侧股管。'],
    ['femoral nerve', '在股动脉外侧，位于股鞘之外。'], ['femoral canal', '股鞘内侧格。'], ['femoral ring', '股管上口，股疝进入股管的通道。']] },
  { title: '腹股沟管与股管', cue: '用腹股沟韧带做定位线。先指出管的位置，再依次回答入口、出口以及通过结构。', rows: [
    ['inguinal canal', '位于腹股沟韧带内侧半上方，连接深环与浅环。'], ['deep inguinal ring', '腹横筋膜开口，位于腹壁下血管外侧。'],
    ['superficial inguinal ring', '腹外斜肌腱膜的裂口。'], ['femoral canal', '位于韧带下方的股鞘内。']] },
  { title: '膈的三个大孔', cue: '从高到低按 T8、T10、T12 排列，然后给每个孔配一条主要通行结构。', rows: [
    ['caval opening', 'T8，位于中心腱，通下腔静脉。'], ['esophageal hiatus', 'T10，通食管及迷走神经干。'],
    ['aortic hiatus', 'T12，通主动脉和胸导管。'], ['diaphragm', '分隔胸腹腔，膈神经支配。']] },
  { title: '心包与心包窦', cue: '先把浆膜心包的壁层、脏层放回位置，再用大血管和左心房给横窦、斜窦定位。', rows: [
    ['fibrous pericardium', '心包的外层，向下与膈中心腱连接。'], ['serous pericardium', '分壁层与脏层，脏层也称心外膜。'],
    ['pericardial cavity', '浆膜心包壁、脏两层之间。'], ['transverse pericardial sinus', '升主动脉及肺动脉干后方。'],
    ['oblique pericardial sinus', '左心房后方的盲端间隙。']] },
  { title: '肺门、肺根与胸膜', cue: '辨图顺序是先找肺纵隔面上的出入口，再辨哪些结构经此出入。', rows: [
    ['hilum of lung', '肺纵隔面上各结构出入的区域。'], ['root of lung', '出入肺门的一束结构。'],
    ['visceral pleura', '贴附肺表面。'], ['parietal pleura', '衬于胸壁等处。'], ['pleural cavity', '胸膜两层之间的潜在间隙。']] },
  { title: '腹膜、网膜和肝门', cue: '沿小网膜右缘找肝十二指肠韧带，再找其后的网膜孔和韧带内的三条主要管道。', rows: [
    ['lesser omentum', '肝与胃小弯、十二指肠上部之间的腹膜结构。'], ['omental bursa', '胃后方的腹膜间隙，也称 lesser sac。'],
    ['epiploic foramen', '网膜囊与其余腹膜腔相通的开口。'], ['hepatoduodenal ligament', '小网膜游离右缘。'],
    ['common bile duct', '韧带内三条主要管道之一。'], ['proper hepatic artery', '由此进入肝门。'], ['hepatic portal vein', '三条管道中通常位置最靠后。']] },
  { title: '消化管壁的四层', cue: '以管腔为起点向外读片，再用黏膜肌层定位黏膜与黏膜下层的界面。', rows: [
    ['mucosa', '由上皮、固有层和黏膜肌层构成。'], ['lamina propria', '黏膜上皮下的结缔组织。'], ['muscularis mucosae', '黏膜最深层的薄肌层。'],
    ['submucosa', '位于黏膜肌层与外肌层之间。'], ['muscularis externa', '多数部位可辨内环和外纵肌。'], ['serosa', '具有间皮的最外层。']] },
  { title: '胰与肝的切片定位', cue: '胰腺先用浅染细胞团确定胰岛，再找外分泌腺泡。肝小叶先定位中央静脉，再看周边门管区。', rows: [
    ['pancreatic islet', '散在于胰腺外分泌部的浅染内分泌细胞团。'], ['centroacinar cell', '胰腺腺泡内可见，接续导管。'],
    ['central vein of hepatic lobule', '经典肝小叶中央的血流出口。'], ['portal triad', '位于经典肝小叶周边，配对辨认三类管道。'],
    ['interlobular bile duct', '门管区内可由立方上皮辨认。']] },
  { title: '肾小管辨认', cue: '看到皮质内的圆形小管，先找刷状缘，再看管腔是否清楚和细胞边界是否明显。', rows: [
    ['proximal convoluted tubule', '刷状缘明显，管腔轮廓常显毛糙。'], ['distal convoluted tubule', '刷状缘不发达，管腔通常较清楚。'],
    ['collecting duct', '常见管腔近圆且细胞界限相对清楚。'], ['brush border', '致密微绒毛形成，近曲小管辨认线索。']] },
  { title: '肾小体与滤过屏障', cue: '依次找入球、出球血管和毛细血管团，再回忆滤液从囊腔流向哪段小管。', rows: [
    ['renal corpuscle', '肾小球与肾小囊的合称。'], ['glomerulus', '肾小囊内的毛细血管团。'], ['bowman capsule', '包围肾小球并收集原尿。'],
    ['podocyte', '构成肾小囊脏层，足突参与形成滤过裂隙。'], ['filtration barrier', '包括有孔内皮、肾小球基底膜与裂隙隔膜。']] },
  { title: '从细支气管到肺泡', cue: '沿肺内气道向远端辨认。观察管壁第一次出现肺泡的位置，再区分两类肺泡上皮细胞。', rows: [
    ['terminal bronchiole', '传导部的末段，管壁无肺泡开口。'], ['respiratory bronchiole', '管壁有肺泡开口，进入呼吸部。'],
    ['alveolar duct', '管壁大部分由肺泡开口组成。'], ['type i pneumocyte', '扁平，覆盖肺泡的大部分表面积。'],
    ['type ii pneumocyte', '分泌表面活性物质，参与肺泡上皮修复。']] },
  { title: '肌内、肌束和肌外膜', cue: '从一根肌纤维向外数到一束，再到整块肌肉。把前缀 endo-、peri-、epi- 分别套回去。', rows: [
    ['endomysium', '一根肌纤维外的薄层结缔组织。'], ['perimysium', '一个肌束外。'], ['epimysium', '整块骨骼肌外。']] },
  { title: '成骨、维持与吸收', cue: '切片上用细胞位置与形态对应功能。新骨表面排列、陷窝内、吸收面多核分别对应三类。', rows: [
    ['osteoblast', '成骨细胞，产生类骨质。'], ['osteocyte', '骨细胞，位于骨陷窝内。'], ['osteoclast', '破骨细胞，常多核，负责骨吸收。']] },
  { title: '滋养层的两层', cue: '从绒毛表面向内看，先经过合体滋养层，再见有清楚细胞界限的细胞滋养层。', rows: [
    ['trophoblast', '胚泡外层，上述两层由其分化。'], ['cytotrophoblast', '内层，细胞界限较清楚。'],
    ['syncytiotrophoblast', '外层，多核合胞体。']] },
  { title: '绒毛分级', cue: '按绒毛核心的变化背三步：滋养层结构，再见胚外中胚层，最后见胎儿血管。', rows: [
    ['primary chorionic villus', '核心主要是细胞滋养层。'], ['secondary chorionic villus', '胚外中胚层进入核心。'],
    ['tertiary chorionic villus', '核心中出现胎儿血管。'], ['intervillous space', '绒毛外侧的母体血液所在空间。']] },
  { title: '三胚层及泌尿系统来源', cue: '先列三胚层，再把中胚层按离中轴由近到远分为轴旁、中间和侧板。', rows: [
    ['ectoderm', '可形成神经系统与表皮等。'], ['mesoderm', '可形成肌、骨和心血管等。'], ['endoderm', '可形成消化和呼吸道的多数衬里上皮。'],
    ['paraxial mesoderm', '在中轴两侧，可形成体节。'], ['intermediate mesoderm', '与泌尿生殖系统发育有关。'],
    ['lateral plate mesoderm', '可分为体壁层与脏壁层。']] },
  { title: '全英题干的关系词', cue: '先圈动词，再找关系两端。遇到神经支配、血管供应和静脉汇流时，答题方向各不相同。', rows: [
    ['innervated by', '后面接提供支配的神经。'], ['supplied by', '在血供题中后面常接动脉。'], ['drains into', '接液体或血液流入的结构。'],
    ['passes through', '接穿过的通道、孔或结构。'], ['derived from', '接胚胎或组织的发育来源。']] }
];

const courseAliases = {
  'quadrangular space': ['quadrilateral space'], 'omental bursa': ['lesser sac'],
  'bowman capsule': ['glomerular capsule', 'Bowman’s capsule'], 'transitional epithelium': ['urothelium'],
  'club cell': ['Clara cell'], 'inner cell mass': ['embryoblast'],
  'epiploic foramen': ['omental foramen'], 'ductus deferens': ['vas deferens'],
  'deep femoral artery': ['profunda femoris artery'], 'hepatic portal vein': ['portal vein'],
  'anterior interventricular branch': ['left anterior descending artery', 'LAD'],
  'posterior interventricular branch': ['posterior descending artery', 'PDA'], 'type ii pneumocyte': ['type II alveolar cell']
};

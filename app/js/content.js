// =====================================================================
// ReproScience AR — learning content
// Form 1 Science (KSSM), Chapter 4: Reproduction
// Edit the text here; the whole app reads from this one file.
//
// Fields per subtopic:
//   id, title, short, color, card      -> card = index of the AR marker (0-6)
//   objectives[]                        -> learning standards for the lesson page
//   sections[]                          -> { heading, text?, bullets?[] }
//   ar      -> { model, glb, caption }   model = procedural model id in models.js
//                                       glb   = optional path to a Blender .glb export
//   anim    -> { id, title, video, steps[] } steps = { at (seconds), text }
//                                       video = optional .mp4 path to play in AR instead
//   quiz[]  -> { q, options[], answer (index), explain }
// =====================================================================

export const CHAPTER = {
  title: 'Chapter 4: Reproduction',
  subtitle: 'Form 1 Science · KSSM',
};

export const SUBTOPICS = [
  // -------------------------------------------------------------- 4.1
  {
    id: '4.1',
    slug: 'sexual-asexual',
    title: 'Sexual and Asexual Reproduction',
    short: 'Two ways living things produce offspring',
    color: '#E86A5C',
    card: 0,
    video: 'assets/videos/4-1.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-1.jpg',
    objectives: [
      'Explain the importance of reproduction',
      'Compare sexual and asexual reproduction',
      'Give examples of organisms for each type of asexual reproduction',
    ],
    sections: [
      {
        heading: 'Why reproduce?',
        text: 'Reproduction is the process of producing new individuals (offspring). It makes sure each species continues to exist and does not become extinct.',
      },
      {
        heading: 'Sexual reproduction',
        text: 'Sexual reproduction involves the fusion of a male gamete (sperm) with a female gamete (ovum) to form a zygote.',
        bullets: [
          'Needs two parents',
          'Offspring show variation (they are not identical to their parents)',
          'Examples: humans, cats, birds, fish, flowering plants',
        ],
      },
      {
        heading: 'Asexual reproduction',
        text: 'Asexual reproduction needs only one parent and does not involve gametes. The offspring are identical to the parent.',
        bullets: [
          'Binary fission: one cell divides into two (Amoeba, Paramecium, bacteria)',
          'Budding: a small bud grows and separates (Hydra, yeast)',
          'Spore formation: spores grow into new organisms (Mucor, ferns, mushrooms)',
          'Vegetative reproduction: new plants grow from roots, stems or leaves (potato tuber, onion bulb, ginger rhizome, Bryophyllum leaf)',
          'Regeneration: a lost body part grows into a new organism (Planaria, starfish)',
        ],
      },
    ],
    ar: {
      model: 'fission',
      glb: null,
      caption: 'Amoeba: one cell, ready to divide by binary fission. Tap a part to see its name.',
    },
    anim: {
      id: 'fission',
      title: 'Binary fission in Amoeba',
      video: null,
      steps: [
        { at: 0, text: 'An Amoeba is a single-celled organism with one nucleus.' },
        { at: 3, text: 'The nucleus divides into two nuclei.' },
        { at: 6, text: 'The cytoplasm pinches in the middle.' },
        { at: 9, text: 'Two identical daughter cells are formed. No gametes are needed!' },
      ],
    },
    quiz: [
      {
        q: 'What is the main purpose of reproduction?',
        options: ['To get energy', 'To continue the species', 'To grow taller', 'To remove waste'],
        answer: 1,
        explain: 'Reproduction produces offspring so that the species does not become extinct.',
      },
      {
        q: 'Which process involves the fusion of a sperm and an ovum?',
        options: ['Budding', 'Binary fission', 'Sexual reproduction', 'Spore formation'],
        answer: 2,
        explain: 'Sexual reproduction is the fusion of male and female gametes to form a zygote.',
      },
      {
        q: 'Hydra reproduces asexually by…',
        options: ['Budding', 'Binary fission', 'Regeneration only', 'Spore formation'],
        answer: 0,
        explain: 'A bud grows on the Hydra’s body and later separates into a new Hydra.',
      },
      {
        q: 'Which statement about asexual reproduction is TRUE?',
        options: [
          'It needs two parents',
          'Offspring show a lot of variation',
          'Offspring are identical to the parent',
          'It always involves gametes',
        ],
        answer: 2,
        explain: 'Only one parent is involved, so offspring are genetically identical to it.',
      },
      {
        q: 'A potato tuber growing into a new plant is an example of…',
        options: ['Vegetative reproduction', 'Binary fission', 'Sexual reproduction', 'Regeneration'],
        answer: 0,
        explain: 'Tubers, bulbs and rhizomes are forms of vegetative reproduction in plants.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.2
  {
    id: '4.2',
    slug: 'human-reproductive-system',
    title: 'Human Reproductive System',
    short: 'Organs, gametes and puberty',
    color: '#4F8FE8',
    card: 1,
    video: 'assets/videos/4-2.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-2.jpg',
    objectives: [
      'Identify the structures of the male and female reproductive systems and their functions',
      'Compare the structure of the sperm and the ovum',
      'Describe the physical changes during puberty',
    ],
    sections: [
      {
        heading: 'Male reproductive system',
        bullets: [
          'Testis: produces sperm and the male sex hormone (testosterone)',
          'Scrotum: holds the testes outside the body, where the temperature is slightly lower and suitable for sperm production',
          'Sperm duct: carries sperm from the testis to the urethra',
          'Seminal vesicle and prostate gland: produce fluids that mix with sperm to form semen',
          'Urethra: carries semen (and urine) out of the body',
          'Penis: delivers sperm into the female reproductive system',
        ],
      },
      {
        heading: 'Female reproductive system',
        bullets: [
          'Ovary: produces ova (egg cells) and the female sex hormones (oestrogen and progesterone)',
          'Fallopian tube (oviduct): carries the ovum to the uterus; fertilisation happens here',
          'Uterus: where the embryo is implanted and develops into a foetus',
          'Cervix: the ring of muscle at the opening of the uterus',
          'Vagina: receives sperm and is the birth canal',
        ],
      },
      {
        heading: 'Sperm vs ovum',
        bullets: [
          'Sperm: very small, has a head (with nucleus), middle piece and a tail for swimming',
          'Ovum: much larger, round, no tail, contains a nucleus and cytoplasm with stored food',
        ],
      },
      {
        heading: 'Puberty',
        text: 'Puberty is the stage when the reproductive organs become mature. It usually starts between ages 9–14 and is controlled by sex hormones.',
        bullets: [
          'Boys: voice deepens, facial hair grows, shoulders broaden, testes start producing sperm',
          'Girls: breasts develop, hips widen, ovulation and menstruation begin',
          'Both: growth spurt, pubic and underarm hair, oily skin and pimples',
        ],
      },
    ],
    ar: {
      model: 'female-system',
      glb: null,
      caption: 'Female reproductive system (front view). Use the switch to see the male system. Tap a part for its function.',
    },
    anim: {
      id: 'ovulation-journey',
      title: 'Journey of the ovum',
      video: null,
      steps: [
        { at: 0, text: 'The ovary releases a mature ovum. This is called ovulation.' },
        { at: 3, text: 'The ovum enters the Fallopian tube.' },
        { at: 6, text: 'Tiny hair-like cilia move the ovum along the tube towards the uterus.' },
        { at: 9, text: 'If it meets a sperm in the Fallopian tube, fertilisation can happen.' },
      ],
    },
    quiz: [
      {
        q: 'Which organ produces sperm?',
        options: ['Prostate gland', 'Testis', 'Urethra', 'Seminal vesicle'],
        answer: 1,
        explain: 'Sperm and testosterone are produced in the testes.',
      },
      {
        q: 'Where does fertilisation normally take place?',
        options: ['Uterus', 'Ovary', 'Fallopian tube', 'Vagina'],
        answer: 2,
        explain: 'The sperm meets the ovum in the Fallopian tube (oviduct).',
      },
      {
        q: 'Why are the testes held outside the body in the scrotum?',
        options: [
          'To make them grow bigger',
          'A slightly lower temperature is suitable for sperm production',
          'To produce hormones faster',
          'To protect them from bacteria',
        ],
        answer: 1,
        explain: 'Sperm are produced best at a temperature slightly lower than normal body temperature.',
      },
      {
        q: 'Which structure does the sperm have but the ovum does NOT?',
        options: ['Nucleus', 'Cytoplasm', 'Tail', 'Cell membrane'],
        answer: 2,
        explain: 'The sperm uses its tail to swim; the ovum has no tail.',
      },
      {
        q: 'Which is a change that happens to BOTH boys and girls during puberty?',
        options: ['Voice deepens', 'Breasts develop', 'Growth spurt', 'Menstruation begins'],
        answer: 2,
        explain: 'Both boys and girls grow quickly (growth spurt) during puberty.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.3
  {
    id: '4.3',
    slug: 'menstrual-cycle',
    title: 'Menstrual Cycle',
    short: 'The monthly 28-day cycle',
    color: '#C45AB3',
    card: 2,
    video: 'assets/videos/4-3.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-3.jpg',
    objectives: [
      'Explain the menstrual cycle and its phases',
      'Identify the fertile phase',
      'Practise good personal hygiene during menstruation',
    ],
    sections: [
      {
        heading: 'What is the menstrual cycle?',
        text: 'The menstrual cycle is a series of changes in the uterus lining and ovary that repeats about every 28 days (it can be between 21–35 days). It starts at puberty.',
      },
      {
        heading: 'Phases of a 28-day cycle',
        bullets: [
          'Day 1–5 · Menstrual phase: the thick uterus lining breaks down and flows out through the vagina with blood',
          'Day 6–11 · Repair phase: the uterus lining repairs itself and starts to thicken; a follicle develops in the ovary',
          'Day 12–17 · Fertile phase: ovulation happens around day 14, when a mature ovum is released from the ovary',
          'Day 18–28 · Premenstrual phase: the uterus lining stays thick and full of blood vessels, ready for a fertilised ovum',
        ],
      },
      {
        heading: 'Fertile phase',
        text: 'The fertile phase is from day 12 to day 17, with ovulation around day 14. Fertilisation is most likely during this time. If there is no fertilisation, the lining breaks down and a new cycle begins.',
      },
      {
        heading: 'Personal hygiene',
        bullets: [
          'Change sanitary pads regularly (every 4–6 hours)',
          'Bathe and keep the genital area clean',
          'Wrap used pads and throw them away properly',
          'Record your cycle on a calendar',
        ],
      },
    ],
    ar: {
      model: 'cycle-wheel',
      glb: null,
      caption: 'The 28-day menstrual cycle wheel. Tap a coloured phase to learn about it.',
      mode: 'video', // 4.3 shows the animated video in AR
    },
    anim: {
      id: 'cycle',
      title: 'One menstrual cycle (28 days)',
      video: null,
      steps: [
        { at: 0, text: 'Day 1–5: Menstrual phase. The uterus lining breaks down.' },
        { at: 2.2, text: 'Day 6–11: Repair phase. The lining starts to thicken again.' },
        { at: 4.8, text: 'Day 12–17: Fertile phase. Ovulation happens around day 14.' },
        { at: 7.3, text: 'Day 18–28: Premenstrual phase. No fertilisation, so the cycle repeats.' },
      ],
    },
    quiz: [
      {
        q: 'How long is an average menstrual cycle?',
        options: ['7 days', '14 days', '28 days', '40 days'],
        answer: 2,
        explain: 'An average cycle is about 28 days, but 21–35 days is normal.',
      },
      {
        q: 'On which day does ovulation usually happen in a 28-day cycle?',
        options: ['Day 1', 'Day 5', 'Day 14', 'Day 28'],
        answer: 2,
        explain: 'The ovum is usually released around day 14.',
      },
      {
        q: 'What happens during menstruation?',
        options: [
          'The ovum is released',
          'The uterus lining breaks down and flows out',
          'The uterus lining becomes thicker',
          'Fertilisation takes place',
        ],
        answer: 1,
        explain: 'During days 1–5 the uterus lining breaks down and leaves the body with blood.',
      },
      {
        q: 'The fertile phase in a 28-day cycle is about…',
        options: ['Day 1–5', 'Day 12–17', 'Day 20–25', 'Day 26–28'],
        answer: 1,
        explain: 'The fertile phase is day 12–17, around ovulation on day 14.',
      },
      {
        q: 'Why does the uterus lining become thick?',
        options: [
          'To prepare for a fertilised ovum to be implanted',
          'To produce ova',
          'To make hormones',
          'To store blood for the baby',
        ],
        answer: 0,
        explain: 'A thick lining rich in blood vessels is ready to receive an embryo.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.4
  {
    id: '4.4',
    slug: 'fertilisation-pregnancy',
    title: 'Fertilisation and Pregnancy',
    short: 'From zygote to foetus',
    color: '#F0A33A',
    card: 3,
    video: 'assets/videos/4-4.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-4.jpg',
    objectives: [
      'Describe fertilisation and the formation of a zygote',
      'Explain implantation and the development of the embryo and foetus',
      'Explain the role of the placenta and umbilical cord',
      'Differentiate identical and non-identical twins',
    ],
    sections: [
      {
        heading: 'Fertilisation',
        text: 'Fertilisation is the fusion of the nucleus of a sperm with the nucleus of an ovum. It happens in the Fallopian tube and forms a zygote.',
      },
      {
        heading: 'From zygote to foetus',
        bullets: [
          'The zygote divides many times to form a ball of cells (embryo)',
          'The embryo moves to the uterus and attaches to the thick uterus wall: this is implantation',
          'After about 8 weeks, the embryo is called a foetus',
          'Pregnancy lasts about 38–40 weeks (around 9 months)',
        ],
      },
      {
        heading: 'Placenta and umbilical cord',
        bullets: [
          'Placenta: where substances are exchanged between the mother’s blood and the foetus’s blood',
          'Oxygen and nutrients pass from mother to foetus; carbon dioxide and waste pass from foetus to mother',
          'Umbilical cord: connects the foetus to the placenta',
          'Amniotic fluid: cushions and protects the foetus from shock',
          'The blood of the mother and the foetus do not mix',
        ],
      },
      {
        heading: 'Twins',
        bullets: [
          'Identical twins: one zygote splits into two embryos; same sex and look alike',
          'Non-identical twins: two ova are fertilised by two different sperm; may be different sexes',
        ],
      },
    ],
    ar: {
      model: 'fertilisation',
      glb: null,
      caption: 'An ovum surrounded by sperm. Only one sperm can fertilise the ovum. Tap a part to see its name.',
    },
    anim: {
      id: 'fertilisation',
      title: 'Fertilisation and early development',
      video: null,
      steps: [
        { at: 0, text: 'Many sperm swim towards the ovum in the Fallopian tube.' },
        { at: 3, text: 'One sperm enters the ovum. The nuclei fuse: fertilisation!' },
        { at: 6, text: 'The zygote divides: 2 cells → 4 cells → a ball of cells (embryo).' },
        { at: 9.5, text: 'The embryo is implanted in the thick uterus wall.' },
      ],
    },
    quiz: [
      {
        q: 'What is formed when a sperm fertilises an ovum?',
        options: ['Foetus', 'Zygote', 'Placenta', 'Embryo sac'],
        answer: 1,
        explain: 'The fusion of the two nuclei produces a zygote.',
      },
      {
        q: 'What is implantation?',
        options: [
          'Release of an ovum from the ovary',
          'Fusion of sperm and ovum',
          'Attachment of the embryo to the uterus wall',
          'Birth of the baby',
        ],
        answer: 2,
        explain: 'The embryo attaches itself to the thick lining of the uterus.',
      },
      {
        q: 'What is the function of the amniotic fluid?',
        options: [
          'Supplies oxygen',
          'Protects the foetus from shock',
          'Removes carbon dioxide',
          'Produces hormones',
        ],
        answer: 1,
        explain: 'Amniotic fluid acts as a cushion that protects the foetus.',
      },
      {
        q: 'Which substance moves from the foetus to the mother through the placenta?',
        options: ['Oxygen', 'Glucose', 'Carbon dioxide', 'Amino acids'],
        answer: 2,
        explain: 'Carbon dioxide and waste products pass from the foetus to the mother’s blood.',
      },
      {
        q: 'Identical twins are formed when…',
        options: [
          'two ova are fertilised by two sperm',
          'one zygote splits into two embryos',
          'one ovum is fertilised by two sperm',
          'two embryos join together',
        ],
        answer: 1,
        explain: 'Identical twins come from a single zygote that separates into two.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.5
  {
    id: '4.5',
    slug: 'foetus-baby-development',
    title: 'Factors Affecting the Development of Foetus and Baby',
    short: 'Nutrition, harmful substances and breast milk',
    color: '#3DAA7D',
    card: 4,
    video: 'assets/videos/4-5.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-5.jpg',
    objectives: [
      'Explain the importance of a balanced diet for a pregnant mother',
      'Explain the effects of harmful substances on the foetus',
      'Compare breast milk and formula milk',
    ],
    sections: [
      {
        heading: 'A healthy pregnancy',
        text: 'A pregnant mother needs a balanced diet because the foetus gets all its nutrients from her blood through the placenta.',
        bullets: [
          'Protein: for growth of foetal cells and tissues',
          'Calcium: for strong bones and teeth',
          'Iron: to make red blood cells (prevents anaemia)',
          'Folic acid and vitamins: for healthy development of the brain and spinal cord',
          'Go for regular prenatal check-ups at the clinic',
        ],
      },
      {
        heading: 'Harmful substances that cross the placenta',
        bullets: [
          'Nicotine from cigarette smoke: can cause low birth weight and premature birth',
          'Alcohol: can damage the brain and cause slow growth',
          'Drugs and some medicines (without a doctor’s advice): can cause birth defects or addiction in the baby',
          'Viruses such as rubella and HIV can pass to the foetus',
        ],
      },
      {
        heading: 'Breast milk vs formula milk',
        bullets: [
          'Breast milk contains antibodies that protect the baby from diseases',
          'It has the right amount of nutrients, is easy to digest, clean and always at the right temperature',
          'Breastfeeding builds a close bond between mother and baby',
          'Exclusive breastfeeding is recommended for the first 6 months',
          'Formula milk has no antibodies and must be prepared hygienically',
        ],
      },
    ],
    ar: {
      model: 'foetus',
      glb: null,
      caption: 'A foetus in the uterus, connected to the placenta by the umbilical cord. Tap a part.',
    },
    anim: {
      id: 'placenta-exchange',
      title: 'What passes through the placenta?',
      video: null,
      steps: [
        { at: 0, text: 'Green particles: oxygen and nutrients travel from the mother to the foetus.' },
        { at: 3.5, text: 'Blue particles: carbon dioxide and waste travel back to the mother.' },
        { at: 7, text: 'Red particles: harmful substances like nicotine and alcohol can ALSO pass through!' },
        { at: 10, text: 'That is why a pregnant mother should avoid smoking, alcohol and drugs.' },
      ],
    },
    quiz: [
      {
        q: 'Why does a pregnant mother need more iron?',
        options: [
          'To build strong bones',
          'To make red blood cells',
          'To digest food',
          'To produce breast milk',
        ],
        answer: 1,
        explain: 'Iron is needed to make haemoglobin in red blood cells and prevent anaemia.',
      },
      {
        q: 'A mother who smokes during pregnancy may give birth to a baby…',
        options: [
          'with a higher birth weight',
          'with a low birth weight',
          'who is immune to diseases',
          'who grows faster',
        ],
        answer: 1,
        explain: 'Nicotine crosses the placenta and can cause low birth weight.',
      },
      {
        q: 'Which is an advantage of breast milk over formula milk?',
        options: [
          'It contains antibodies',
          'It must be boiled first',
          'It has more sugar',
          'It is sold in shops',
        ],
        answer: 0,
        explain: 'Antibodies in breast milk help protect the baby against infections.',
      },
      {
        q: 'Which nutrient is important for strong bones and teeth of the foetus?',
        options: ['Iron', 'Calcium', 'Fat', 'Fibre'],
        answer: 1,
        explain: 'Calcium is used to build bones and teeth.',
      },
      {
        q: 'Which of these can pass from the mother to the foetus through the placenta?',
        options: ['Only oxygen', 'Only nutrients', 'Alcohol and nicotine too', 'Nothing harmful can pass'],
        answer: 2,
        explain: 'The placenta cannot block many harmful substances, so they reach the foetus.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.6
  {
    id: '4.6',
    slug: 'infertility-contraception',
    title: 'Infertility and Contraception',
    short: 'Causes, treatments and prevention of pregnancy',
    color: '#7A6BE0',
    card: 5,
    video: 'assets/videos/4-6.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-6.jpg',
    objectives: [
      'Explain the causes of infertility and the ways to treat it',
      'Explain the methods of contraception',
    ],
    sections: [
      {
        heading: 'Infertility',
        text: 'Infertility is when a couple is unable to have a child (conceive).',
        bullets: [
          'Causes in men: low sperm count, abnormal sperm, hormonal imbalance',
          'Causes in women: blocked Fallopian tubes, irregular ovulation, hormonal imbalance, problems with the uterus',
          'Other factors: smoking, alcohol, stress, age and some diseases',
        ],
      },
      {
        heading: 'Treating infertility',
        bullets: [
          'Hormone treatment: to help the ovary release ova or increase sperm production',
          'Surgery: to open blocked Fallopian tubes or sperm ducts',
          'In vitro fertilisation (IVF): the ovum is fertilised by sperm outside the body, then the embryo is placed in the uterus',
        ],
      },
      {
        heading: 'Contraception',
        text: 'Contraception means methods used to prevent pregnancy.',
        bullets: [
          'Condom: stops sperm from entering the female body; also reduces the spread of sexually transmitted infections',
          'Contraceptive pill: contains hormones that stop ovulation',
          'Intrauterine device (IUD): placed in the uterus to prevent implantation',
          'Spermicide: a chemical that kills sperm',
          'Vasectomy: the sperm ducts are cut and tied',
          'Ligation: the Fallopian tubes are cut and tied',
          'Rhythm method: avoiding the fertile phase of the menstrual cycle',
        ],
      },
    ],
    ar: {
      model: 'blocked-tube',
      glb: null,
      caption: 'A blocked Fallopian tube: sperm cannot reach the ovum. Tap the block to learn more.',
    },
    anim: {
      id: 'blocked',
      title: 'Why a blocked tube causes infertility',
      video: null,
      steps: [
        { at: 0, text: 'Sperm swim up the Fallopian tube towards the ovum.' },
        { at: 3.5, text: 'The tube is blocked, so the sperm cannot get past.' },
        { at: 7, text: 'The ovum and sperm never meet, so fertilisation cannot happen.' },
        { at: 9.5, text: 'Surgery can open the tube, or IVF can fertilise the ovum outside the body.' },
      ],
    },
    quiz: [
      {
        q: 'Which is a cause of infertility in women?',
        options: ['Low sperm count', 'Blocked Fallopian tubes', 'Too much breast milk', 'Regular ovulation'],
        answer: 1,
        explain: 'Blocked tubes stop the sperm and ovum from meeting.',
      },
      {
        q: 'In IVF, where does fertilisation take place?',
        options: ['In the uterus', 'In the Fallopian tube', 'Outside the body', 'In the ovary'],
        answer: 2,
        explain: '“In vitro” means fertilisation happens outside the body, in a laboratory dish.',
      },
      {
        q: 'How does the contraceptive pill prevent pregnancy?',
        options: [
          'It kills sperm',
          'It contains hormones that stop ovulation',
          'It blocks the Fallopian tube',
          'It removes the ovum',
        ],
        answer: 1,
        explain: 'The hormones in the pill prevent the ovary from releasing an ovum.',
      },
      {
        q: 'Vasectomy is a method where…',
        options: [
          'the Fallopian tubes are cut and tied',
          'the sperm ducts are cut and tied',
          'a device is placed in the uterus',
          'a chemical kills sperm',
        ],
        answer: 1,
        explain: 'Cutting and tying the sperm ducts stops sperm from leaving the body.',
      },
      {
        q: 'Which contraceptive method also reduces the spread of sexually transmitted infections?',
        options: ['Rhythm method', 'Ligation', 'Condom', 'Contraceptive pill'],
        answer: 2,
        explain: 'A condom forms a barrier, which also helps prevent the spread of infections.',
      },
    ],
  },

  // -------------------------------------------------------------- 4.7
  {
    id: '4.7',
    slug: 'plant-reproduction',
    title: 'Plant Reproduction',
    short: 'Flowers, pollination and seeds',
    color: '#E0B81F',
    card: 6,
    video: 'assets/videos/4-7.mp4', // lesson video, also plays in AR
    poster: 'assets/videos/4-7.jpg',
    objectives: [
      'Identify the parts of a flower and their functions',
      'Explain pollination and its types',
      'Describe fertilisation in plants and the formation of seeds and fruits',
      'Explain the conditions needed for seed germination',
    ],
    sections: [
      {
        heading: 'Parts of a flower',
        bullets: [
          'Petals: brightly coloured to attract insects',
          'Sepals: protect the flower when it is still a bud',
          'Stamen (male part) = anther + filament. The anther produces pollen grains (male gametes)',
          'Pistil (female part) = stigma + style + ovary. The ovary contains ovules (female gametes)',
          'Stigma: sticky surface that receives pollen grains',
        ],
      },
      {
        heading: 'Pollination',
        text: 'Pollination is the transfer of pollen grains from the anther to the stigma.',
        bullets: [
          'Self-pollination: pollen goes to the stigma of the same flower or another flower on the same plant',
          'Cross-pollination: pollen goes to a flower on a different plant of the same species',
          'Agents: insects, wind, birds, water and humans',
          'Insect-pollinated flowers: large, colourful petals, scent and nectar, sticky pollen',
          'Wind-pollinated flowers: small dull petals, feathery stigma, light and dry pollen',
        ],
      },
      {
        heading: 'Fertilisation in plants',
        bullets: [
          'The pollen grain on the stigma grows a pollen tube down the style to the ovule',
          'The male nucleus fuses with the female nucleus in the ovule to form a zygote',
          'After fertilisation, the ovule becomes the seed and the ovary becomes the fruit',
        ],
      },
      {
        heading: 'Seed germination',
        bullets: [
          'Germination needs water, oxygen and a suitable temperature',
          'Seed parts: testa (seed coat), micropyle, cotyledon (food store), plumule (becomes the shoot), radicle (becomes the root)',
        ],
      },
    ],
    ar: {
      model: 'flower',
      glb: null,
      caption: 'Cross-section of a flower. Tap each part to see its name and function.',
    },
    anim: {
      id: 'pollination',
      title: 'Pollination and fertilisation',
      video: null,
      steps: [
        { at: 0, text: 'A bee visits the flower and picks up pollen grains from the anther.' },
        { at: 3.5, text: 'Pollen grains land on the sticky stigma: pollination!' },
        { at: 6.5, text: 'A pollen tube grows down the style towards the ovule.' },
        { at: 9.5, text: 'Male and female nuclei fuse. The ovule becomes a seed; the ovary becomes a fruit.' },
      ],
    },
    quiz: [
      {
        q: 'Which part of the flower produces pollen grains?',
        options: ['Stigma', 'Anther', 'Ovary', 'Sepal'],
        answer: 1,
        explain: 'Pollen grains (male gametes) are produced in the anther.',
      },
      {
        q: 'Pollination is the transfer of pollen from the…',
        options: ['stigma to anther', 'anther to stigma', 'ovary to ovule', 'petal to sepal'],
        answer: 1,
        explain: 'Pollen moves from the anther to the stigma.',
      },
      {
        q: 'After fertilisation, the ovary develops into the…',
        options: ['Seed', 'Fruit', 'Petal', 'Pollen tube'],
        answer: 1,
        explain: 'The ovule becomes the seed and the ovary becomes the fruit.',
      },
      {
        q: 'Which is a feature of a wind-pollinated flower?',
        options: [
          'Large colourful petals',
          'Sweet scent and nectar',
          'Feathery stigma',
          'Sticky pollen',
        ],
        answer: 2,
        explain: 'A feathery stigma catches light pollen grains carried by the wind.',
      },
      {
        q: 'Which condition is NOT needed for seed germination?',
        options: ['Water', 'Oxygen', 'Suitable temperature', 'Light'],
        answer: 3,
        explain: 'Seeds germinate using stored food, so light is not needed to start germination.',
      },
    ],
  },
];

export const byId = (id) => SUBTOPICS.find((s) => s.id === id);
export const byCard = (i) => SUBTOPICS.find((s) => s.card === i);

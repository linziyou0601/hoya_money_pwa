/** 畫面的選擇：建築風格、晝夜、島主的物種與穿戴，與還沒解鎖的那一樣要做的事 */

/** 這個領域的字 */
export default {
  styles: {
    neoclassical: {
      name: 'Neoclassical',
      hint: 'Colonnades and pediments, balustraded stone bridge, three-masted sailing ship',
    },
    baroque: {
      name: 'Baroque',
      hint: 'Curved gables and statues, statue-lined bridge, Spanish galleon',
    },
    gothic: { name: 'Gothic', hint: 'Pointed arches and flying buttresses, gatehouse bridge, cog' },
    tudor: { name: 'Tudor', hint: 'Half-timbered houses, bridge lined with houses, carrack' },
    nordic: { name: 'Nordic', hint: 'Plank walls and steep roofs, covered bridge, longship' },
    american: {
      name: 'American',
      hint: 'Timber and brick houses, suspension bridge, paddle steamer',
    },
    mediterranean: {
      name: 'Mediterranean',
      hint: 'Whitewashed walls and red tiles, plaster arch bridge, lateen-rigged fishing boat',
    },
    moorish: {
      name: 'Moorish',
      hint: 'Horseshoe arches and tiles, horseshoe-arch bridge, Arab dhow',
    },
    tropical: { name: 'Tropical', hint: 'Stilt houses and thatch, plank bridge, outrigger canoe' },
    tang: {
      name: 'Tang',
      hint: 'Bracket sets and grand roofs, round-arch stone bridge, tower ship',
    },
    minnan: {
      name: 'Minnan',
      hint: 'Swallowtail ridges and red brick, stone slab bridge, Fuchuan ship',
    },
    japanese: {
      name: 'Japanese',
      hint: 'Timber frames and tiled roofs, drum bridge, yakatabune houseboat',
    },
    egyptian: { name: 'Egyptian', hint: 'Pylons and obelisks, stone beam bridge, papyrus boat' },
    byzantine: { name: 'Byzantine', hint: 'Domes and mosaics, arcaded aqueduct bridge, dromon' },
    russian: {
      name: 'Russian',
      hint: 'Onion domes and painted timberwork, wooden trestle bridge, koch',
    },
    mughal: {
      name: 'Mughal',
      hint: 'White domes and pointed arches, multi-arch bridge with pavilions, pleasure barge',
    },
    thai: { name: 'Thai', hint: 'Tiered gables and golden spires, teak bridge, longtail boat' },
    tibetan: {
      name: 'Tibetan',
      hint: 'Trapezoidal watchtowers and prayer flags, iron chain bridge, yak-hide coracle',
    },
    dutch: {
      name: 'Dutch',
      hint: 'Stepped gables and windmills, drawbridge, flat-bottomed sailing barge',
    },
    artdeco: {
      name: 'Art Deco',
      hint: 'Stepped-back towers, steel arch bridge, streamlined ocean liner',
    },
    megalithic: {
      name: 'Megalithic',
      hint: 'Standing stones and turf roofs, log bridge, hide-covered currach',
    },
    dravidian: {
      name: 'Dravidian',
      hint: 'Gopurams and pillared halls, stone pillar bridge, rice barge',
    },
    sahel: { name: 'Sahelian', hint: 'Mud walls and timber spikes, pontoon bridge, pinasse' },
    aztec: {
      name: 'Aztec',
      hint: 'Stepped temples and feathered serpents, lake causeway, dugout canoe',
    },
    huizhou: {
      name: 'Huizhou',
      hint: 'Whitewashed walls and horse-head gables, stepping-stone bridge, black-awning boat',
    },
    hanok: {
      name: 'Hanok',
      hint: 'Dancheong paint and hip-and-gable roofs, Geumcheon bridge, turtle ship',
    },
    inca: {
      name: 'Inca',
      hint: 'Polygonal stonework and terraces, grass rope bridge, balsa raft',
    },
    victorian: {
      name: 'Victorian',
      hint: 'Polychrome brick and cast iron, cantilever truss bridge, narrowboat',
    },
    artnouveau: {
      name: 'Art Nouveau',
      hint: 'Curves and broken-tile mosaic, slanted stone colonnade, glass-roofed tour boat',
    },
    bauhaus: {
      name: 'Bauhaus',
      hint: 'White walls and ribbon windows, slender pier slab bridge, catamaran ferry',
    },
    brutalist: { name: 'Brutalist', hint: 'Exposed concrete, box girder bridge, tugboat' },
    futurist: {
      name: 'Futurist',
      hint: 'Diagrids and green roofs, double helix bridge, hydrofoil',
    },
  },
  skies: {
    auto: 'By time of day',
    dawn: 'Dawn',
    noon: 'Noon',
    dusk: 'Dusk',
    night: 'Night',
  },
  keepers: {
    otter: 'Otter',
    bear: 'Bear',
    penguin: 'Penguin',
    robot: 'Robot',
    owl: 'Owl',
    cat: 'Cat',
    fox: 'Fox',
    rabbit: 'Rabbit',
    panda: 'Panda',
    turtle: 'Sea turtle',
  },
  outfits: {
    none: 'No outfit',
    daily: 'Everyday',
    rain: 'Raincoat',
    sailor: 'Sailor suit',
    work: 'Overalls',
    winter: 'Winter coat',
    festive: 'Festive robe',
    suit: 'Suit',
    space: 'Space suit',
  },
  headwear: {
    none: 'No headwear',
    hood: 'Hood',
    sailor: 'Sailor cap',
    hardhat: 'Hard hat',
    crown: 'Crown',
    beret: 'Beret',
    wreath: 'Flower crown',
  },
  props: {
    none: 'Empty-handed',
    telescope: 'Telescope',
    umbrella: 'Umbrella',
    book: 'Book',
    flag: 'Flag',
    wrench: 'Wrench',
    lifebuoy: 'Lifebuoy',
    piggy: 'Piggy bank',
    pouch: 'Coin pouch',
    key: 'Key',
    can: 'Watering can',
    scales: 'Scales',
    abacus: 'Abacus',
  },
  locks: {
    cards: 'Reach {n} more card threshold | Reach {n} more card thresholds',
    task: 'Complete the task "{name}" once',
  },
}

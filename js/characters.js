/**
 * Single source of truth for all playable Jujutsu Kaisen characters,
 * their 4 signature techniques, kanji flashes, color accents, and hand gestures.
 */
export const CHARACTERS = [
  {
    id: 'gojo',
    name: 'Gojo',
    fullName: 'Satoru Gojo',
    jp: '五条 悟',
    accent: '#c264ff',
    leftColor: 'blue',
    rightColor: 'red',
    domainId: 'unlimited_void',
    domainName: 'Unlimited Void',
    domainJp: '無量空処',
    hint: 'Left: Blue (Pinch → Pull) · Right: Red (Point → Blast) · Together: Purple',
    actions: [
      { id: 'blue_toggle', label: 'Blue', kanji: '蒼', kind: 'blue', hotkey: 'B', desc: 'Summon/toggle Lapse: Blue orb on left hand.' },
      { id: 'blue_pull', label: 'Pull', kanji: '蒼', kind: 'blue', subtle: true, hotkey: '1', desc: 'Pinch, fist, or thrust left hand for Maximum Output vortex pull.' },
      { id: 'red_toggle', label: 'Red', kanji: '赫', kind: 'red', hotkey: 'R', desc: 'Summon/toggle Reversal: Red orb on right hand.' },
      { id: 'red_blast', label: 'Blast', kanji: '赫', kind: 'red', subtle: true, hotkey: '2', desc: 'Point, flick, or push right hand for directional repulsion blast.' },
      { id: 'merge', label: 'Merge', kanji: '∞', kind: 'purple', subtle: true, hotkey: 'M', desc: 'Pull Blue & Red into a binary convergence spiral.' },
      { id: 'purple', label: 'Purple', kanji: '茈', kind: 'purple', hotkey: 'Space', desc: 'Bring both hands together and thrust forward to unleash Hollow Purple.' },
      { id: 'domain', label: 'Void', kanji: '無', kind: 'domain', hotkey: 'D', desc: 'Expand Domain: Unlimited Void cosmic eclipse tunnel.' }
    ]
  },
  {
    id: 'sukuna',
    name: 'Sukuna',
    fullName: 'Ryomen Sukuna',
    jp: '両面宿儺',
    accent: '#ff2b4a',
    leftColor: 'red',
    rightColor: 'red',
    domainId: 'malevolent_shrine',
    domainName: 'Malevolent Shrine',
    domainJp: '伏魔御廚子',
    hint: 'Swipe: Dismantle · Together/Claw: Cleave · Hold/Space: Fuga',
    actions: [
      { id: 'dismantle', label: 'Dismantle', kanji: '解', kind: 'red', hotkey: '1', desc: 'Swipe either hand to fire flying invisible slash arcs across the screen.' },
      { id: 'cleave', label: 'Cleave', kanji: '捌', kind: 'red', hotkey: '2', desc: 'Bring hands together or make a fist to unleash a web of lethal cuts.' },
      { id: 'fuga', label: 'Fuga', kanji: '開', kind: 'gold', hotkey: 'Space', desc: 'Open Furnace: blaze a scorching crimson-gold flame arrow detonation.' },
      { id: 'domain', label: 'Shrine', kanji: '伏', kind: 'domain', hotkey: 'D', desc: 'Expand Domain: Malevolent Shrine crimson sky and relentless slash storm.' }
    ]
  },
  {
    id: 'yuji',
    name: 'Yuji',
    fullName: 'Yuji Itadori',
    jp: '虎杖 悠仁',
    accent: '#ff4252',
    leftColor: 'blue',
    rightColor: 'red',
    domainId: 'yuji_domain',
    domainName: 'Hometown Horizon',
    domainJp: '心象領域',
    hint: 'Punch/Thrust: Divergent Fist · Both Hands/Space: Black Flash',
    actions: [
      { id: 'divergent', label: 'Divergent', kanji: '径', kind: 'blue', hotkey: '1', desc: 'Thrust a hand forward for a cursed impact followed by a delayed second shockwave.' },
      { id: 'barrage', label: 'Barrage', kanji: '連', kind: 'red', hotkey: '2', desc: 'Unleash a rapid combo of alternating cyan and crimson cursed strikes.' },
      { id: 'black_flash', label: 'Black Flash', kanji: '黒', kind: 'blackflash', hotkey: 'Space', desc: 'Strike at 0.000001s — spatial distortion with jagged black-crimson lightning.' },
      { id: 'domain', label: 'Domain', kanji: '魂', kind: 'domain', hotkey: 'D', desc: 'Expand a serene dusk sky domain with floating spirit embers.' }
    ]
  },
  {
    id: 'megumi',
    name: 'Megumi',
    fullName: 'Megumi Fushiguro',
    jp: '伏黒 恵',
    accent: '#59a8ff',
    leftColor: 'shadow',
    rightColor: 'gold',
    domainId: 'shadow_garden',
    domainName: 'Chimera Shadow Garden',
    domainJp: '嵌合暗翳庭',
    hint: 'Swipe: Divine Dogs · Spread: Nue Lightning · Space: Mahoraga Wheel',
    actions: [
      { id: 'dogs', label: 'Dogs', kanji: '玉', kind: 'shadow', hotkey: '1', desc: 'Summon twin shadow wolf lunges with obsidian ink trails.' },
      { id: 'nue', label: 'Nue', kanji: '鵺', kind: 'gold', hotkey: '2', desc: 'Release a massive golden-violet storm of Nue lightning bolts.' },
      { id: 'mahoraga', label: 'Wheel', kanji: '魔', kind: 'gold', hotkey: 'Space', desc: 'Summon and spin Mahoraga’s Eight-Handled Dharma Wheel to adapt.' },
      { id: 'domain', label: 'Shadows', kanji: '嵌', kind: 'domain', hotkey: 'D', desc: 'Expand Domain: Chimera Shadow Garden rising obsidian ink waves.' }
    ]
  },
  {
    id: 'yuta',
    name: 'Yuta',
    fullName: 'Yuta Okkotsu',
    jp: '乙骨 憂太',
    accent: '#42e8d4',
    leftColor: 'cyan',
    rightColor: 'purple',
    domainId: 'mutual_love',
    domainName: 'Mutual Love',
    domainJp: '真贋相愛',
    hint: 'Left: Rika Aura · Point: Cursed Speech · Both/Space: Love Beam',
    actions: [
      { id: 'rika', label: 'Rika', kanji: '里', kind: 'cyan', hotkey: '1', desc: 'Manifest Rika’s spectral teal-violet cursed aura and claw ring.' },
      { id: 'cursed_speech', label: 'Stop!', kanji: '止', kind: 'cyan', hotkey: '2', desc: 'Emit an expanding Cursed Speech shockwave ring that freezes then shatters particles.' },
      { id: 'love_beam', label: 'Love Beam', kanji: '愛', kind: 'purple', hotkey: 'Space', desc: 'Fire a colossal blinding Pure Love energy beam across the frame.' },
      { id: 'domain', label: 'Swords', kanji: '真', kind: 'domain', hotkey: 'D', desc: 'Expand Domain: Authentic Mutual Love field of floating katana silhouettes.' }
    ]
  },
  {
    id: 'geto',
    name: 'Geto',
    fullName: 'Suguru Geto',
    jp: '夏油 傑',
    accent: '#a970ff',
    leftColor: 'purple',
    rightColor: 'shadow',
    domainId: 'womb_profusion',
    domainName: 'Womb Profusion',
    domainJp: '胎蔵遍野',
    hint: 'Move Hands: Cursed Swarm · Together/Space: Maximum Uzumaki',
    actions: [
      { id: 'swarm', label: 'Swarm', kanji: '呪', kind: 'shadow', hotkey: '1', desc: 'Release a writhing swarm of dark-violet ocular cursed spirits.' },
      { id: 'uzumaki', label: 'Uzumaki', kanji: '渦', kind: 'purple', hotkey: 'Space', desc: 'Condense cursed spirits into a colossal spinning Uzumaki spiral vortex.' },
      { id: 'domain', label: 'Profusion', kanji: '胎', kind: 'domain', hotkey: 'D', desc: 'Expand Domain: Womb Profusion eclipse pillars and dark aura rings.' }
    ]
  },
  {
    id: 'choso',
    name: 'Choso',
    fullName: 'Choso',
    jp: '脹相',
    accent: '#e62e4d',
    leftColor: 'red',
    rightColor: 'red',
    domainId: 'blood_scale',
    domainName: 'Flowing Red Scale',
    domainJp: '赫鱗躍動',
    hint: 'Pinch/Click: Supernova Orbs · Thrust/Space: Piercing Blood',
    actions: [
      { id: 'supernova', label: 'Supernova', kanji: '超', kind: 'red', hotkey: '1', desc: 'Orbit compressed crimson blood orbs that detonate in an omnidirectional burst.' },
      { id: 'piercing_blood', label: 'Piercing', kanji: '穿', kind: 'red', hotkey: 'Space', desc: 'Fire a razor-thin supersonic jet of compressed blood straight across the camera.' },
      { id: 'domain', label: 'Red Scale', kanji: '鱗', kind: 'domain', hotkey: 'D', desc: 'Ignite Flowing Red Scale crimson overdrive aura and drifting blood embers.' }
    ]
  },
  {
    id: 'nanami',
    name: 'Nanami',
    fullName: 'Kento Nanami',
    jp: '七海 建人',
    accent: '#f5c542',
    leftColor: 'gold',
    rightColor: 'cyan',
    domainId: 'overtime',
    domainName: 'Overtime',
    domainJp: '時間外労働',
    hint: 'Swipe: 7:3 Ratio Mark · Thrust/Space: Ratio Critical · 2: Collapse',
    actions: [
      { id: 'ratio_mark', label: '7:3 Mark', kanji: '七', kind: 'gold', hotkey: '1', desc: 'Draw a sharp glowing 7:3 ratio target line across the camera.' },
      { id: 'ratio_crit', label: 'Critical', kanji: '十', kind: 'gold', hotkey: 'Space', desc: 'Strike the weak point with a blinding golden-white shatter slash.' },
      { id: 'collapse', label: 'Collapse', kanji: '瓦', kind: 'cyan', hotkey: '2', desc: 'Shatter the environment with cascading golden shockwaves and debris.' },
      { id: 'domain', label: 'Overtime', kanji: '残', kind: 'domain', hotkey: 'D', desc: 'Activate Overtime golden surge aura around your camera feed.' }
    ]
  }
];

export const CHARACTER_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

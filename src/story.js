window.TLJ = window.TLJ || {};

TLJ.Story = (function () {
  // 50 recognisable city locations starting with the user's exact 1-10 progression
  const STAGE_NAMES = [
    // ACT 1 & 2 (1-10)
    "Abandoned Railway Station",
    "Railway Parking Area",
    "City Bus Terminal",
    "City Hall",
    "City Market",
    "Restaurant Kitchen",
    "Ramon's House",
    "Residential Streets",
    "Old School",
    "Emergency Medical Centre",
    // ACT 3 (11-20)
    "East Pharmacy Block",
    "Municipal Library",
    "Downtown Metro Plaza",
    "Post Office Annex",
    "Clocktower Arcade",
    "Freight Rail Yard",
    "Ironworks Loading Bay",
    "Central Paramedic Depot",
    "Warehouse Corridor",
    "Smelter Gatehouse",
    // ACT 4 (21-30)
    "Riverside Clinic",
    "Saint Jude Courtyard",
    "Radiology Hallway",
    "Quarantine Wing",
    "Hospital Rooftop Access",
    "Subway Service Shaft",
    "Flooded Drainage Tunnel",
    "Old Storm Culvert",
    "Abandoned Metro Line",
    "North Pump Station",
    // ACT 5 (31-40)
    "Military Checkpoint Alpha",
    "Watchtower Access Road",
    "Armory Courtyard",
    "Evacuation Tent Camp",
    "South Quarantine Gate",
    "Collapsed Highway Ramp",
    "Gridlocked Overpass",
    "Tollbooth Ruins",
    "River Bridge Crossing",
    "Highway North Junction",
    // ACT 6, 7 & 8 (41-50)
    "Pinecrest Colony Gate",
    "Suburban Water Tower",
    "Broken Streetlight Lane",
    "Hillside Terrace",
    "Beacon Ridge Overlook",
    "Safe-Zone Outer Fence",
    "Floodlight Corridor",
    "Shelter Courtyard",
    "Inner Guard Perimeter",
    "North Shelter Gate",
  ];

  // Clue & location metadata for the interactive illustrated city map
  const CLUES = [
    { title: "Station Note", text: "Evacuation buses staged behind the Railway Parking Area.", expects: "Escape the concourse." },
    { title: "Parking Ticket", text: "A crumpled transfer points straight to the City Bus Terminal.", expects: "Find a working route." },
    { title: "Blocked Schedule", text: "Transit notice redirects civilians to City Hall.", expects: "Evacuation orders." },
    { title: "Evacuation Notice", text: "Emergency supplies & survivors moved toward City Market.", expects: "Proof of the shelter." },
    { title: "Survivor Chalk Mark", text: "Fresh arrows lead through the Restaurant Kitchen alley.", expects: "Food and a shortcut." },
    { title: "Handwritten Note", text: "'If you're alive, knock twice at Ramon's House.'", expects: "Another survivor." },
    { title: "Ramon's Map", text: "Ramon knows a shortcut through Residential Streets to the north.", expects: "A guide and ally." },
    { title: "School Siren Log", text: "Bus routes from the Old School headed toward the medical centre.", expects: "Signs of your son." },
    { title: "Child's Drawing", text: "A teacher marked the Emergency Medical Centre in red crayon.", expects: "Evacuation list." },
    { title: "Medical Manifest", text: "The convoy took antibiotics north via East Pharmacy Block.", expects: "First major boss." },
    { title: "Radio Fragment", text: "Static mentions shelter maps stored at the Municipal Library.", expects: "Clear city map." },
    { title: "Archivist Log", text: "Downtown Metro Plaza remained open for north-side crossings.", expects: "Transit shortcut." },
    { title: "Stamped Letter", text: "Evacuees dropped family notes at the Post Office Annex.", expects: "News from home." },
    { title: "Clocktower Notice", text: "A guard scrawled 'Watch for shooters near the Arcade.'", expects: "Ranged threat ahead." },
    { title: "Freight Keycard", text: "Access tunnel runs straight across the Freight Rail Yard.", expects: "Industrial route." },
    { title: "Painted Arrow", text: "Blue markings guide survivors through Ironworks Loading Bay.", expects: "Cover and steel walls." },
    { title: "Paramedic Signal", text: "Weak flare rising from the Central Paramedic Depot.", expects: "Another survivor." },
    { title: "Elena's Radio", text: "Elena joins you. Her charts lead through the Warehouse Corridor.", expects: "Tactical support." },
    { title: "Fuel Log", text: "Heavy boss sightings block the Smelter Gatehouse.", expects: "Clear the gate." },
    { title: "Clinic Badge", text: "North bridge is down. Detour past Riverside Clinic.", expects: "Boss battle & clue." },
    { title: "Ambulance Dispatch", text: "Emergency triage moved to Saint Jude Courtyard.", expects: "A quiet moment." },
    { title: "Torn Locket", text: "A moment of silence before pushing into the Radiology Hallway.", expects: "Hard truth revealed." },
    { title: "UV Corridor Map", text: "Exit seals open toward the Quarantine Wing.", expects: "Long blind corridors." },
    { title: "Exit Sign", text: "Emergency stairs lead to Hospital Rooftop Access.", expects: "Survey the north." },
    { title: "Signal Flare", text: "North tunnels start at the Subway Service Shaft.", expects: "Halfway mark." },
    { title: "Maintenance Plan", text: "Dry passage skirts the Flooded Drainage Tunnel.", expects: "Tight turns." },
    { title: "Torch Marking", text: "Chalk X marks safe footing through the Old Storm Culvert.", expects: "Ranged ambushes." },
    { title: "Subway Map", text: "Northbound line leads out along the Abandoned Metro Line.", expects: "Subterranean stretch." },
    { title: "Pump Key", text: "Boss guards the valves in North Pump Station.", expects: "Ascend to surface." },
    { title: "Military Order", text: "Last defense formed at Military Checkpoint Alpha.", expects: "Heavy resistance." },
    { title: "Watchtower Log", text: "North road remains open via Watchtower Access Road.", expects: "Armed zombies." },
    { title: "Supply Crate", text: "Ammo manifest points into the Armory Courtyard.", expects: "Resupply chance." },
    { title: "Evac Clipboard", text: "Families were bused from Evacuation Tent Camp to the highway.", expects: "Son's convoy name." },
    { title: "Gate Code", text: "South Quarantine Gate unlocks the highway ramp.", expects: "Break the perimeter." },
    { title: "Highway Sign", text: "North Shelter 4 km ahead via Collapsed Highway Ramp.", expects: "Open firing lanes." },
    { title: "Flare Casing", text: "Fresh flare trail across Gridlocked Overpass.", expects: "Ranged crossfire." },
    { title: "Tollbooth Note", text: "'Keep moving. Bridges still hold north of Tollbooth Ruins.'", expects: "Final stretch ahead." },
    { title: "Radio Broadcast", text: "'Shelter beacon active past River Bridge Crossing.'", expects: "Hope renewed." },
    { title: "Bridge Barricade", text: "Heavy horde guards Highway North Junction.", expects: "Major boss fight." },
    { title: "Colony Map", text: "Safe trail enters Pinecrest Colony Gate.", expects: "Outskirts reached." },
    { title: "Water Tower Note", text: "Beacon visible from the Suburban Water Tower.", expects: "Ten stages left." },
    { title: "Flashlight Trail", text: "Marked lamps guide through Broken Streetlight Lane.", expects: "Dark crimson haze." },
    { title: "Family Photo", text: "A neighbor left directions pointing up Hillside Terrace.", expects: "Memories linger." },
    { title: "Beacon Glow", text: "Generator hum echoes down from Beacon Ridge Overlook.", expects: "Final perimeter." },
    { title: "Perimeter Pass", text: "Floodlights visible beyond Safe-Zone Outer Fence.", expects: "Five stages left." },
    { title: "Security Intercom", text: "Voice crackles: 'Follow the Floodlight Corridor!'", expects: "Almost home." },
    { title: "Courtyard Bell", text: "Someone rings the bell inside Shelter Courtyard.", expects: "Close enough to hear." },
    { title: "Guard Warning", text: "'Something massive broke through the Inner Guard Perimeter!'", expects: "Brace for battle." },
    { title: "Final Signal", text: "Your son is right beyond the North Shelter Gate.", expects: "The final stand." },
    { title: "Home", text: "The gate stands open. You kept your promise.", expects: "Reunion." },
  ];

  // 50 unique, emotionally evolving diary notes (with recurring line "Just a little further, son.")
  const NOTES = [
    "I thought the station would be the hardest part. I was wrong. Every street looks the same now. I keep wondering if he's still waiting for me.",
    "He always hated being alone in the dark. I remember how he'd hold my hand whenever the lights went out. I hope he remembers what I told him.",
    "My phone is dead. I don't even know if he can hear me anymore. But I made him a promise, and I'm not going to break it.",
    "I should have held his hand tighter. I should never have let go. Just hold on a little longer, son. Dad is coming.",
    "Another road. Another night. I can barely feel my legs, but I can still remember his voice. That is enough to keep me moving.",
    "The kitchen smelled of burnt ash and broken glass. Still, someone left a note directing survivors to Ramon's place. Maybe I don't have to walk alone.",
    "I met Ramon today. Gruff, cautious, sharp-eyed—the first real person I've trusted since the sirens started. Just a little further, son.",
    "These narrow streets feel like they're closing in. Ramon keeps reminding me to watch corners and save our shields for the worst stretches.",
    "Seeing the empty school desks broke something quiet inside me. A child's drawing pointed north toward the medical centre. Hope still leaves breadcrumbs.",
    "The Emergency Medical Centre nearly took everything we had. Those strange purple shooters caught us off guard. Ten down. Forty to go.",
    "The pharmacy smelled stale and antiseptic. I grabbed what little wasn't smashed. Every block feels heavier than the last.",
    "Ramon found a city map inside the library. For the first time, I can trace a real line all the way to the North Shelter.",
    "Downtown's plaza is nothing but echoes and shattered signs. We moved fast and didn't stop to count the shadows.",
    "I checked the dead letter bins at the post office—foolish, I know. Still, reading what other families hoped for reminded me I'm not alone in this.",
    "Ranged zombies lined the clocktower arcade. Ramon cursed under his breath and kept pulling me behind cover. Good thing he's stubborn.",
    "Rusty freight cars block half the rail yard. Just a little further, son—every mile I swallow is one less mile between us.",
    "Metal groans overhead in the loading bay. Sparks scatter across the walls whenever a shot goes wide. We keep pushing north.",
    "We found Elena at the paramedic depot. Calm under pressure, steady with a rifle. For the first time in days, the odds feel faintly human.",
    "Elena keeps tracking exits while Ramon watches our flanks. It's strange how quickly strangers become family when the night refuses to end.",
    "The smelter gatehouse was a nightmare of heat and gunfire. Between the three of us, we broke through. I don't want to think about what comes next.",
    "Riverside Clinic looked untouched from the outside, hollowed out inside. Ramon has been unusually quiet since we crossed the lobby.",
    "I learned the truth today. My wife didn't make it. I've already lost her—I'm not losing my son too.",
    "My hands kept shaking through every corridor in radiology. Elena squeezed my shoulder once without speaking. I'm grateful neither of them tried to lie to me.",
    "Quarantine wing walls still bear painted arrows pointing north. Every step feels heavier now, carrying both grief and a promise.",
    "Halfway there. Twenty-five locations behind me. Just a little further, son. Just a little further.",
    "Dropping into the subway shaft meant leaving the open sky behind. Down here, sound bounces off every concrete wall.",
    "Cold drainage water soaked through my boots. Ramon cracked one quiet joke just to keep Elena and me from losing our nerve.",
    "I can barely tell night from day inside the culvert. I only measure time by footsteps and breathing.",
    "An abandoned metro car sat frozen across the tracks. I thought of Platform 4 and almost froze right beside it. Elena pulled me through the gap.",
    "Something huge guarded the pump station. We spent everything we had to drop it and finally climbed back into the open air.",
    "Military Checkpoint Alpha was supposed to stop this outbreak. Seeing sandbags torn wide open makes it hard to breathe.",
    "A dead radio crackled softly on the watchtower desk. We waited ten seconds in silence, hoping for a human voice. Nothing answered.",
    "The armory yielded barely enough to keep going. Still, every single shield and cartridge counts now.",
    "I saw our neighborhood's name on an evacuation clipboard inside the tent camp. My heart nearly stopped—his convoy really did head north.",
    "Thirty-five behind us. The South Quarantine Gate fell open, and ahead lies the open ruin of the highway.",
    "Stalled cars line the collapsed ramp like iron skeletons. Ranged enemies use every wreck as cover.",
    "Wind tears straight across the gridlocked overpass. Ramon's shoulder is bruised bad, yet he refuses to lag a single step behind.",
    "The tollbooth shelter had one scribbled sentence on its wall: 'Keep moving. Bridges still hold.' I needed to read that more than I admitted.",
    "We heard it—an actual automated emergency broadcast repeating north of the river bridge. The shelter beacon is real.",
    "Forty down. Ten to go. That junction nearly broke us all. Just a little further, son. Dad is almost there.",
    "Pinecrest Colony feels eerily close to home. Small fences, quiet yards, faint stars slipping behind the crimson haze.",
    "I stopped beside the water tower to catch my breath and looked north. There's a pale electric glow hugging the horizon.",
    "Every bone in my body begs me to stop. I whisper his name under my breath and keep moving anyway.",
    "From Hillside Terrace, we finally saw the real floodlights of the safe zone. Elena smiled for the first time since we met her.",
    "Forty-five behind us. Five streets remain. I'm terrified of how close we are—because that means we can't afford to fail now.",
    "The outer fence hums with generator power. The best sound I've heard since that train pulled in.",
    "Floodlights slice through the red smoke overhead. I keep hearing his laugh in every gust of wind.",
    "I can almost hear the courtyard bell from here. Ramon checked his ammo twice and nodded silently. He knows what's ahead.",
    "Inner perimeter breached. Whatever waits at the North Shelter Gate is the last wall between us. Just a little further, son.",
    "It's over. The gate is open. I kept my promise.",
  ];

  // Intro cinematic beats: son boards train, zombies spotted in rear compartment, window phone call, father picks up gun
  const INTRO_SCENES = [
    {
      id: "station",
      duration: 3.6,
      caption: "ABANDONED RAILWAY STATION — 6:54 PM",
      sub: "Your son boards the northbound train just as emergency sirens echo through the concourse.",
    },
    {
      id: "chaos",
      duration: 3.6,
      caption: "INFECTED IN THE LAST COMPARTMENT",
      sub: "Zombies lunge inside the rear car! Doors slam shut and the train begins to roll away.",
    },
    {
      id: "phone_son",
      duration: 3.6,
      speaker: "SON",
      caption: "\"Dad... I'm scared.\"",
      sub: "Through the moving train window, he presses his phone to the glass as the train pulls out.",
    },
    {
      id: "phone_dad",
      duration: 3.8,
      speaker: "FATHER",
      caption: "\"Don't worry, son. I'll be there. I promise.\"",
      sub: "The signal breaks. Father picks up a dropped pistol on the platform and steps into the dark.",
    },
  ];

  // Act 3: Companion introduction cutscenes (Stage 07 & Stage 18)
  const RAMON_JOIN_LINES = [
    { speaker: "RAMON", voice: "ramon_join_0", text: "Easy, easy! Lower the gun—I'm not one of them." },
    { speaker: "FATHER", voice: "ramon_join_1", text: "I'm looking for my son. The northbound train left without me." },
    { speaker: "RAMON", voice: "ramon_join_2", text: "Name's Ramon. I know these streets better than anyone alive." },
    { speaker: "RAMON", voice: "ramon_join_3", text: "You won't make it north alone. I've got your flank—let's move." },
  ];

  const ELENA_JOIN_LINES = [
    { speaker: "ELENA", voice: "elena_join_0", text: "Over here! Behind the barricade—quietly!" },
    { speaker: "FATHER", voice: "elena_join_1", text: "Are you hurt? We're trying to reach the North Shelter." },
    { speaker: "ELENA", voice: "elena_join_2", text: "I'm Elena, paramedic. My clinic went dark two nights ago." },
    { speaker: "ELENA", voice: "elena_join_3", text: "I can patch small wounds if you drop low. Take me with you." },
  ];

  // Act 4: Wife's death revelation (exact user dialogue)
  const WIFE_REVELATION_LINES = [
    { speaker: "RAMON", voice: "wife_0", text: "There's something you need to know. I've been trying to find the right time to tell you." },
    { speaker: "FATHER", voice: "wife_1", text: "What is it?" },
    { speaker: "RAMON", voice: "wife_2", text: "I knew your family. I was near your neighbourhood when everything happened." },
    { speaker: "FATHER", voice: "wife_3", text: "Where is she? Have you seen her?" },
    { speaker: "RAMON", voice: "wife_4", text: "I'm sorry, brother. Your wife... she didn't make it." },
    { speaker: "FATHER", voice: "wife_5", text: "No. Don't say that. She was supposed to be with him. She was supposed to keep him safe." },
    { speaker: "RAMON", voice: "wife_6", text: "She did everything she could." },
    { speaker: "FATHER", voice: "wife_7", text: "And now he's all alone..." },
    { speaker: "FATHER", voice: "wife_8", text: "I've already lost her. I'm not losing my son too.", pause: true },
  ];

  // Act 6: Companion sacrifices during Final Boss
  const SACRIFICE_RAMON_LINES = [
    { speaker: "RAMON", voice: "ramon_sac_0", text: "Go! Your boy is waiting!" },
    { speaker: "FATHER", voice: "ramon_sac_1", text: "I'm not leaving you!" },
    { speaker: "RAMON", voice: "ramon_sac_2", text: "You promised him. Don't make that promise meaningless!" },
  ];

  const SACRIFICE_ELENA_LINES = [
    { speaker: "ELENA", voice: "elena_sac_0", text: "Both of us have come this far. One of us has to make sure you finish this." },
    { speaker: "FATHER", voice: "elena_sac_1", text: "Elena—no!" },
    { speaker: "ELENA", voice: "elena_sac_2", text: "Just a little further... go bring him home." },
  ];

  // Act 7: Phase 2 Final Boss Flashback & Scripted 30% Revival
  const REVIVAL_LINES = [
    { speaker: "SON", voice: "revival_0", text: "\"Dad... I'm scared.\"" },
    { speaker: "FATHER", voice: "revival_1", text: "\"Don't worry, son. I'll be there.\"" },
    { speaker: "FATHER", voice: "revival_2", text: "NOT YET. MY SON IS WAITING." },
  ];

  // Act 8: Final Reunion dialogue (Son hidden at first, Dad calls, Son responds & runs out to hug)
  const REUNION_LINES = [
    { speaker: "FATHER", voice: "reunion_0", text: "Son...? Are you in here? It's Dad." },
    { speaker: "SON", voice: "reunion_1", text: "...Dad? Is it really you?" },
    { speaker: "SON", voice: "reunion_2", text: "Dad! You came! I was so scared!" },
    { speaker: "FATHER", voice: "reunion_3", text: "I told you I would. I'm here now—I'm not letting go again." },
  ];

  // Villain / Boss intros & dying human-awakening lines (real person briefly breaking through)
  const BOSS_INTROS = {
    5: [
      { speaker: "WATCHMAN", voice: "boss_intro_5_0", text: "Wait... stay back! I can't control my hands!" },
      { speaker: "FATHER", voice: "boss_intro_5_1", text: "I'm sorry. I have to pass to reach my son." },
    ],
    10: [
      { speaker: "WARDEN", voice: "boss_intro_10_0", text: "Stay back... please... my body won't stop moving!" },
      { speaker: "FATHER", voice: "boss_intro_10_1", text: "I'm sorry. I have to get through to find my son." },
    ],
    15: [
      { speaker: "CLERK", voice: "boss_intro_15_0", text: "No... don't look at me... get out of the arcade!" },
      { speaker: "FATHER", voice: "boss_intro_15_1", text: "Hang on. I'll end this." },
    ],
    20: [
      { speaker: "FOREMAN", voice: "boss_intro_20_0", text: "Run... while I can still hold the gate back..." },
      { speaker: "FATHER", voice: "boss_intro_20_1", text: "I'll end this quickly. Hold on." },
    ],
    25: [
      { speaker: "NURSE", voice: "boss_intro_25_0", text: "The stairs... they're trapped... turn back..." },
      { speaker: "FATHER", voice: "boss_intro_25_1", text: "I can't turn back. He's waiting." },
    ],
    30: [
      { speaker: "ENGINEER", voice: "boss_intro_30_0", text: "Turn around... the tunnels swallow everyone." },
      { speaker: "FATHER", voice: "boss_intro_30_1", text: "Not me. I made a promise." },
    ],
    35: [
      { speaker: "SENTRY", voice: "boss_intro_35_0", text: "Perimeter breached... save yourself..." },
      { speaker: "FATHER", voice: "boss_intro_35_1", text: "I'm saving my son." },
    ],
    40: [
      { speaker: "CAPTAIN", voice: "boss_intro_40_0", text: "I tried to guard this bridge for them... I failed." },
      { speaker: "FATHER", voice: "boss_intro_40_1", text: "Rest easy. I'll carry it from here." },
    ],
    45: [
      { speaker: "SCOUT", voice: "boss_intro_45_0", text: "The lights are so close... don't let it stop you..." },
      { speaker: "FATHER", voice: "boss_intro_45_1", text: "I won't. Just a little further." },
    ],
    50: [
      { speaker: "HARBINGER", voice: "boss_intro_50_0", text: "You dragged yourself through fifty ruins... for one boy?" },
      { speaker: "FATHER", voice: "boss_intro_50_1", text: "He's everything I have left. Move." },
    ],
  };

  const BOSS_DEATH_HUMAN = {
    5: [
      { speaker: "WATCHMAN", voice: "boss_death_5_0", text: "Thank you... take my spare magazines." },
      { speaker: "WATCHMAN", voice: "boss_death_5_1", text: "Look for Ramon's House past the market. He'll help you." },
    ],
    10: [
      { speaker: "DOCTOR", voice: "boss_death_10_0", text: "Thank you... the noise finally stopped." },
      { speaker: "DOCTOR", voice: "boss_death_10_1", text: "The evacuation convoy went north. Keep your ammo close... save him." },
    ],
    15: [
      { speaker: "CLERK", voice: "boss_death_15_0", text: "The quiet feels so good... take my ammo." },
      { speaker: "CLERK", voice: "boss_death_15_1", text: "Stay off the main tracks if you can. Good luck, dad." },
    ],
    20: [
      { speaker: "FOREMAN", voice: "boss_death_20_0", text: "I can feel the cold air again... thank you." },
      { speaker: "FOREMAN", voice: "boss_death_20_1", text: "Follow the hospital road past the smelter. Don't look back." },
    ],
    25: [
      { speaker: "NURSE", voice: "boss_death_25_0", text: "Take what's left in my pack... you'll need it underground." },
      { speaker: "NURSE", voice: "boss_death_25_1", text: "Don't stop until you hear his voice again." },
    ],
    30: [
      { speaker: "ENGINEER", voice: "boss_death_30_0", text: "The surface hatch is clear... I'm finally free." },
      { speaker: "ENGINEER", voice: "boss_death_30_1", text: "Just a little further, father. He's still out there." },
    ],
    35: [
      { speaker: "SENTRY", voice: "boss_death_35_0", text: "Good shot... take my reserve rounds." },
      { speaker: "SENTRY", voice: "boss_death_35_1", text: "The highway ramp is straight ahead. Bring him home." },
    ],
    40: [
      { speaker: "CAPTAIN", voice: "boss_death_40_0", text: "I see the stars again... you beat it." },
      { speaker: "CAPTAIN", voice: "boss_death_40_1", text: "The North Shelter floodlights are just past Pinecrest. Go." },
    ],
    45: [
      { speaker: "SCOUT", voice: "boss_death_45_0", text: "Five streets left... take every bullet I carried." },
      { speaker: "SCOUT", voice: "boss_death_45_1", text: "You're almost home. Finish this for both of us." },
    ],
    50: [
      { speaker: "SURVIVOR", voice: "boss_death_50_0", text: "...I was someone's father once, too." },
      { speaker: "SURVIVOR", voice: "boss_death_50_1", text: "Open the gate. Don't keep your boy waiting." },
    ],
  };

  function getStageName(stage) {
    const idx = Math.max(0, Math.min(STAGE_NAMES.length - 1, stage - 1));
    return STAGE_NAMES[idx];
  }

  function getNextDestinationName(stage) {
    if (stage >= 50) return "NORTH SHELTER — REUNION";
    return getStageName(stage + 1);
  }

  function getNoteForStage(stage) {
    const idx = Math.max(0, Math.min(NOTES.length - 1, stage - 1));
    return NOTES[idx];
  }

  function getClueInfo(stage) {
    const idx = Math.max(0, Math.min(CLUES.length - 1, stage - 1));
    return CLUES[idx];
  }

  return {
    STAGE_NAMES,
    CLUES,
    NOTES,
    INTRO_SCENES,
    WIFE_REVELATION_LINES,
    RAMON_JOIN_LINES,
    ELENA_JOIN_LINES,
    SACRIFICE_RAMON_LINES,
    SACRIFICE_ELENA_LINES,
    REVIVAL_LINES,
    REUNION_LINES,
    BOSS_INTROS,
    BOSS_DEATH_HUMAN,
    getStageName,
    getNextDestinationName,
    getNoteForStage,
    getClueInfo,
  };
})();

// =========================================================================
// ВПИШИТЕ СЮДА ЧЕТЫРЕ 16-ЗНАЧНЫХ ID ЗАДАЧ ИЗ FTB QUESTS:
// =========================================================================
var BRASS_START_ID  = "5A7B0B2EDDA969D0";
var BRASS_TURNIN_ID = "72386AD57B1A3823";
var HEAVY_START_ID  = "521788FC0227433C";
var HEAVY_TURNIN_ID = "3665FA59481427FE";

// =========================================================================
// 1. Выпадение уникальных жетонов СТРОГО с квестовых патрулей (1.21.1)
// =========================================================================
EntityEvents.death(event => {
  let victim = event.entity;
  if (!victim || String(victim.type) != 'minecraft:wither_skeleton') return;

  let tags = victim.tags;
  let nbtStr = victim.nbt.toString();
  if (!tags.contains('quest_patrol_target') && !nbtStr.includes('quest_patrol_target')) return;

  let isHeavy = tags.contains('heavy_patrol_unit') || nbtStr.includes('heavy_patrol');
  let itemId = isHeavy ? 'minecraft:ominous_trial_key' : 'minecraft:trial_key';
  let customName = isHeavy ? '§c§lЖетон тяжёлого карателя' : '§6§lЖетон латунного патруля';

  let itemEntity = victim.level.createEntity('minecraft:item');
  itemEntity.setPosition(victim.x, victim.y + 0.5, victim.z);
  itemEntity.mergeNbt({
    Item: {
      id: itemId,
      count: 1,
      components: {
        'minecraft:custom_name': `"${customName}"`
      }
    }
  });
  itemEntity.spawn();
});

// =========================================================================
// 2. Точное разделение кнопок диалога MCA:
//    - Уменьшение hearts (negative: 1)  -> Взять контракт (executeMissionAccept)
//    - Увеличение hearts (positive: 2)  -> Сдать жетоны (executeMissionTurnin)
// =========================================================================
ServerEvents.tick(event => {
  let tick = event.server.tickCount;
  if (tick % 5 !== 0) return;

  event.server.players.forEach(player => {
    if (!player.isAlive()) return;
    let pData = player.persistentData;

    let box = player.boundingBox.inflate(5.0);
    let entities = player.level.getEntities(player, box);
    let nearGuard = null;
    entities.forEach(e => {
      let t = String(e.type);
      if (t == 'mca:male_villager' || t == 'mca:female_villager') {
        nearGuard = e;
      }
    });

    if (!nearGuard) return;

    let gNbt = nearGuard.nbt.toString();
    let isGuard = nearGuard.tags.contains('mca_class_assigned') || gNbt.includes('mca:guard');
    if (!isGuard) return;

    // Достаём точное число сердец (hearts) без квадратных скобок
    if (!gNbt.includes('hearts:')) return;
    let afterHearts = gNbt.split('hearts:').pop().trim();
    let curHearts = parseInt(afterHearts);
    if (isNaN(curHearts)) return;

    let guardKey = 'mca_hrt_' + String(nearGuard.uuid);

    // При первом подходе запоминаем текущие сердца без срабатывания
    if (!pData.contains(guardKey)) {
      pData.putInt(guardKey, curHearts);
      return;
    }

    let prevHearts = pData.getInt(guardKey);
    if (prevHearts == curHearts) return;

    // Обновляем запомненное значение
    pData.putInt(guardKey, curHearts);

    let now = player.level.time;
    let lastAction = pData.getLong('lastMcaButtonTime');
    if (lastAction > 0 && 40 > (now - lastAction)) return;
    pData.putLong('lastMcaButtonTime', now);

    // Если сердца уменьшились — нажата кнопка "1. Взять контракт"
    if (prevHearts > curHearts) {
      executeMissionAccept(player, nearGuard, event.server);
    } 
    // Если сердца выросли — нажата кнопка "2. Сдать жетоны" (никогда не спавнит отряд!)
    else if (curHearts > prevHearts) {
      executeMissionTurnin(player, event.server);
    }
  });
});

// =========================================================================
// 2.5. Функции выдачи контракта и сдачи жетонов
// =========================================================================
function executeMissionAccept(player, guard, server) {
  // Защита от спама: не спавним новый отряд, если в радиусе 150 блоков ещё жив текущий!
  let scanBox = player.boundingBox.inflate(150.0);
  let around = player.level.getEntities(player, scanBox);
  let aliveCount = 0;
  around.forEach(m => {
    if (m.isAlive() && m.tags.contains('quest_patrol_target')) {
      aliveCount += 1;
    }
  });

  if (aliveCount > 0) {
    player.tell(`§e[Стража] §fОтряд уже в окрестностях (${aliveCount} чел.)! Сначала зачисти их.`);
    return 0;
  }

  let isEliteGuard = guard.tags.contains('mca_elite_guard') || guard.tags.contains('mca_paladin_guard');
  let pName = player.username;

  if (isEliteGuard) {
    server.runCommandSilent(`ftbquests change_progress ${pName} complete ${HEAVY_START_ID}`);
    player.tell('§c[Командир стражи] §f«Контракт на §cОтряд карателей §fвыдан. Принеси мне 3 их шифр-жетона!»');
    spawnMissionPatrol(player, true, '§c[Тревога] §fЭлитный отряд карателей замечен на подступах к деревне!');
  } else {
    server.runCommandSilent(`ftbquests change_progress ${pName} complete ${BRASS_START_ID}`);
    player.tell('§e[Стражник] §f«Контракт на §eЛатунный патруль §fвыдан. Ликвидируй их и сдай мне 3 жетона!»');
    spawnMissionPatrol(player, false, '§e[Разведка] §fЛатунный патруль обнаружен в окрестностях! Прозвучал сигнал тревоги.');
  }
  return 1;
}

function executeMissionTurnin(player, server) {
  let pName = player.username;
  let heavyCount = player.inventory.count('minecraft:ominous_trial_key');
  let brassCount = player.inventory.count('minecraft:trial_key');

  if (heavyCount > 2) {
    server.runCommandSilent(`clear ${pName} minecraft:ominous_trial_key 3`);
    server.runCommandSilent(`ftbquests change_progress ${pName} complete ${HEAVY_TURNIN_ID}`);
    player.playSound('minecraft:entity.villager.celebrate', 1.0, 1.0);
    player.tell('§a[Командир стражи] §f«Жетоны карателей приняты! Открой журнал §6FTB Quests§f, чтобы забрать свою награду.»');
    return 1;
  }

  if (brassCount > 2) {
    server.runCommandSilent(`clear ${pName} minecraft:trial_key 3`);
    server.runCommandSilent(`ftbquests change_progress ${pName} complete ${BRASS_TURNIN_ID}`);
    player.playSound('minecraft:entity.villager.celebrate', 1.0, 1.0);
    player.tell('§a[Стражник] §f«Отличная работа, жетоны приняты! Забери свою награду в журнале §6FTB Quests§f.»');
    return 1;
  }

  player.playSound('minecraft:entity.villager.no', 1.0, 1.0);
  player.tell('§6[Стража] §f«У тебя ещё нет 3 опознавательных жетонов с патруля. Возвращайся, когда соберёшь их!»');
  return 0;
}

// =========================================================================
// 3. Функция спавна отряда на дистанции 70–90 блоков
// =========================================================================
function spawnMissionPatrol(player, isHeavy, alertMessage) {
  let level = player.level;
  let angle = Math.random() * Math.PI * 2;
  let dist = 70.0 + Math.random() * 20.0;

  let chosenX = Math.floor(player.x + Math.cos(angle) * dist);
  let chosenZ = Math.floor(player.z + Math.sin(angle) * dist);
  let chosenDist = Math.round(dist);

  let dirName = 'неподалёку';
  let dx = chosenX - player.x;
  let dz = chosenZ - player.z;
  if (Math.abs(dx) > Math.abs(dz)) {
    dirName = dx > 0 ? 'на востоке' : 'на западе';
  } else {
    dirName = dz > 0 ? 'на юге' : 'на севере';
  }

  player.playSound('minecraft:event.raid.horn', 1.2, isHeavy ? 0.8 : 1.1);
  player.tell(`${alertMessage} §7(Ищите их ${dirName}, ~${chosenDist} блоков отсюда)`);

  let offsets = [
    { ox: -2, oz: -1 },
    { ox:  2, oz: -1 },
    { ox: -1, oz:  2 },
    { ox:  1, oz:  2 }
  ];

  offsets.forEach(pos => {
    let sx = chosenX + pos.ox;
    let sz = chosenZ + pos.oz;
    let sy = level.getHeight('motion_blocking_no_leaves', sx, sz);

    let mob = level.createEntity('minecraft:wither_skeleton');
    mob.setPosition(sx + 0.5, sy + 1.0, sz + 0.5);
    mob.spawn();

    let isHeavyUnit = Math.random() > 0.5;
    let pool = [];
    let chosen = null;

    if (isHeavy) {
      mob.tags.add('heavy_patrol');
      mob.tags.add('heavy_patrol_unit');
      mob.tags.add('tactical_patrol_unit');
      mob.tags.add('quest_patrol_target');

      mob.customName = isHeavyUnit ? '§cТяжелый каратель' : '§4Элитный стрелок';
      mob.setHeadArmorItem(isHeavyUnit ? 'protection_pixel:lanceras_helmet' : 'protection_pixel:nightdemonas_helmet');
      mob.setChestArmorItem('protection_pixel:wingsofprismas_chestplate');
      mob.setLegsArmorItem(isHeavyUnit ? 'protection_pixel:anchorpointas_leggings' : 'protection_pixel:slingshot_leggings');
      mob.setFeetArmorItem('protection_pixel:socks_boots');

      if (isHeavyUnit) {
        pool = [
          { gun: 'scguns:earths_corpse', ammo: 'scguns:standard_bullet' },
          { gun: 'scguns:basker',        ammo: 'scguns:standard_bullet' }
        ];
      } else {
        pool = [
          { gun: 'scguns:astella', ammo: 'scguns:advanced_round' },
          { gun: 'scguns:locust',  ammo: 'scguns:advanced_round' }
        ];
      }

      chosen = pool[Math.floor(Math.random() * pool.length)];
      mob.setMainHandItem(chosen.gun);
      mob.setOffHandItem(chosen.ammo);

      mob.potionEffects.add('minecraft:absorption', 999999, isHeavyUnit ? 9 : 7, false, false);
      mob.potionEffects.add('minecraft:resistance', 999999, 1, false, false);
    } else {
      mob.tags.add('brass_patrol');
      mob.tags.add('tactical_patrol_unit');
      mob.tags.add('quest_patrol_target');

      mob.customName = isHeavyUnit ? '§6Латунный штурмовик' : '§eЛатунный стрелок';
      mob.setHeadArmorItem(isHeavyUnit ? 'protection_pixel:lancer_helmet' : 'protection_pixel:plague_helmet');
      mob.setChestArmorItem('protection_pixel:pioneer_chestplate');
      mob.setLegsArmorItem(isHeavyUnit ? 'protection_pixel:anchorpoint_leggings' : 'protection_pixel:slingshot_leggings');
      mob.setFeetArmorItem('protection_pixel:socks_boots');

      if (isHeavyUnit) {
        pool = [
          { gun: 'scguns:combat_shotgun', ammo: 'scguns:buckshot' },
          { gun: 'scguns:blunderbuss',    ammo: 'scguns:buckshot' }
        ];
      } else {
        pool = [
          { gun: 'scguns:fencer_carabine', ammo: 'scguns:standard_bullet' },
          { gun: 'scguns:defender_pistol', ammo: 'scguns:standard_bullet' }
        ];
      }

      chosen = pool[Math.floor(Math.random() * pool.length)];
      mob.setMainHandItem(chosen.gun);
      mob.setOffHandItem(chosen.ammo);

      mob.potionEffects.add('minecraft:absorption', 999999, isHeavyUnit ? 4 : 3, false, false);
      mob.potionEffects.add('minecraft:resistance', 999999, 0, false, false);
    }

    mob.mergeNbt({
      PersistenceRequired: 1,
      ArmorDropChances: [0.15, 0.15, 0.15, 0.15],
      HandDropChances: [0.15, 0.25]
    });
  });
}

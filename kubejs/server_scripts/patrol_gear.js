// =========================================================================
// ЧАСТЬ 1: Экипировка, "плотность" и арсенал патрулей Ambush (0 ошибок Rhino)
// =========================================================================
EntityEvents.spawned('minecraft:wither_skeleton', event => {
  let entity = event.entity;
  let tags = entity.tags;
  let nbtStr = entity.nbt.toString();

  let isBrass = tags.contains('brass_patrol') || nbtStr.includes('brass_patrol');
  let isHeavy = tags.contains('heavy_patrol') || nbtStr.includes('heavy_patrol');

  if (!isBrass && !isHeavy) return;

  entity.tags.add('tactical_patrol_unit');
  if (isHeavy) {
    entity.tags.add('heavy_patrol_unit');
  }

  let isHeavyUnit = Math.random() > 0.65;
  let pool = [];
  let chosen = null;

  if (isBrass) {
    entity.customName = isHeavyUnit ? '§6Латунный штурмовик' : '§eЛатунный стрелок';
    entity.setHeadArmorItem(isHeavyUnit ? 'protection_pixel:lancer_helmet' : 'protection_pixel:plague_helmet');
    entity.setChestArmorItem('protection_pixel:pioneer_chestplate');
    entity.setLegsArmorItem(isHeavyUnit ? 'protection_pixel:anchorpoint_leggings' : 'protection_pixel:slingshot_leggings');
    entity.setFeetArmorItem('protection_pixel:socks_boots');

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
    entity.setMainHandItem(chosen.gun);
    entity.setOffHandItem(chosen.ammo);

    entity.potionEffects.add('minecraft:absorption', 999999, isHeavyUnit ? 4 : 3, false, false);
    entity.potionEffects.add('minecraft:resistance', 999999, 0, false, false);

  } else if (isHeavy) {
    entity.customName = isHeavyUnit ? '§cТяжелый каратель' : '§4Элитный стрелок';
    entity.setHeadArmorItem(isHeavyUnit ? 'protection_pixel:lanceras_helmet' : 'protection_pixel:nightdemonas_helmet');
    entity.setChestArmorItem('protection_pixel:wingsofprismas_chestplate');
    entity.setLegsArmorItem(isHeavyUnit ? 'protection_pixel:anchorpointas_leggings' : 'protection_pixel:slingshot_leggings');
    entity.setFeetArmorItem('protection_pixel:socks_boots');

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
    entity.setMainHandItem(chosen.gun);
    entity.setOffHandItem(chosen.ammo);

    entity.potionEffects.add('minecraft:absorption', 999999, isHeavyUnit ? 9 : 7, false, false);
    entity.potionEffects.add('minecraft:resistance', 999999, 1, false, false);
  }

  entity.mergeNbt({
    ArmorDropChances: [0.15, 0.15, 0.15, 0.15],
    HandDropChances: [0.15, 0.25]
  });
});

// =========================================================================
// ЧАСТЬ 2: Упреждающий тактический стрейф и фазовый рывок (без ambiguous playSound)
// =========================================================================
ServerEvents.tick(event => {
  if (event.server.tickCount % 40 !== 0) return;

  event.server.entities.forEach(entity => {
    if (entity.type != 'minecraft:wither_skeleton' || !entity.isAlive()) return;

    let tags = entity.tags;
    let nbtStr = entity.nbt.toString();
    let isPatrol = tags.contains('tactical_patrol_unit') || nbtStr.includes('brass_patrol') || nbtStr.includes('heavy_patrol');
    if (!isPatrol) return;

    let target = entity.level.getNearestPlayer(entity, 32);
    if (!target) return;

    let isHeavy = tags.contains('heavy_patrol_unit') || nbtStr.includes('heavy_patrol');

    if (isHeavy && (entity.maxHealth * 0.5) > entity.health && !tags.contains('used_phase_shift')) {
      entity.tags.add('used_phase_shift');

      let dx = target.x - entity.x;
      let dz = target.z - entity.z;
      let len = Math.sqrt(dx * dx + dz * dz) || 1;
      let side = Math.random() > 0.5 ? 1 : -1;

      let flankX = target.x + (-dz / len) * 5.0 * side;
      let flankZ = target.z + (dx / len) * 5.0 * side;

      entity.level.spawnParticles('minecraft:soul_fire_flame', true, entity.x, entity.y + 1.0, entity.z, 0.4, 0.6, 0.4, 25, 0.05);
      entity.playSound('minecraft:entity.enderman.teleport', 1.0, 1.2);

      entity.potionEffects.add('minecraft:invisibility', 35, 0, false, false);
      entity.potionEffects.add('minecraft:speed', 45, 4, false, false);
      entity.navigation.moveTo(flankX, target.y, flankZ, 2.2);
      return;
    }

    if (Math.random() > 0.35) {
      let vx = entity.x - target.x;
      let vz = entity.z - target.z;
      let len = Math.sqrt(vx * vx + vz * vz) || 1;
      let dir = Math.random() > 0.5 ? 1 : -1;

      let strafeX = entity.x + (-vz / len) * 4.5 * dir;
      let strafeZ = entity.z + (vx / len) * 4.5 * dir;

      entity.level.spawnParticles('minecraft:cloud', true, entity.x, entity.y + 0.2, entity.z, 0.25, 0.1, 0.25, 10, 0.04);
      entity.playSound('minecraft:entity.player.attack.sweep', 0.8, 1.5);

      entity.potionEffects.add('minecraft:speed', 25, 3, false, false);
      entity.navigation.moveTo(strafeX, entity.y, strafeZ, 1.8);
    }
  });
});

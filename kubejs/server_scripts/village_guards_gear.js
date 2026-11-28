// =========================================================================
// Обмундирование и боевой ИИ стражи MCA:
// - Снайперы (бывшие лучники): антралит + scguns:niami (стрелы) + штык-нож
// - Пехотинцы (60% стражей): антралит + fencer_carabine + штык-нож
// - Штурмовики (20% стражей): алмазно-стальной сет + combat_shotgun + штык-нож
// - Тяжёлые паладины (20% стражей): алмазно-стальной сет + simplyswords:hearthflame
// =========================================================================
ServerEvents.tick(event => {
  let tick = event.server.tickCount;

  // 1. Контроль снаряжения каждые 2 тика (защита от сброса на ванильный лук/меч)
  if (tick % 2 === 0) {
    event.server.entities.forEach(guard => {
      let type = String(guard.type);
      if (type != 'mca:male_villager' && type != 'mca:female_villager') return;
      if (!guard.isAlive()) return;

      let nbtStr = guard.nbt.toString().toLowerCase();
      let isArcher = nbtStr.includes('archer');
      let isGuard = nbtStr.includes('guard');
      if (!isArcher && !isGuard) return;

      if (isArcher) {
        guard.mergeNbt({
          profession: 'mca:guard',
          VillagerData: { profession: 'mca:guard' }
        });
      }

      if (!guard.tags.contains('mca_class_assigned')) {
        guard.tags.add('mca_class_assigned');
        if (isArcher) {
          guard.tags.add('mca_sniper_guard');
        } else {
          let roll = Math.random();
          if (roll > 0.80) {
            guard.tags.add('mca_paladin_guard');
          } else if (roll > 0.60) {
            guard.tags.add('mca_elite_guard');
          } else {
            guard.tags.add('mca_regular_guard');
          }
        }
      }

      let isPaladin = guard.tags.contains('mca_paladin_guard');
      let isElite = guard.tags.contains('mca_elite_guard');
      let isSniper = guard.tags.contains('mca_sniper_guard');

      let currentWeapon = guard.mainHandItem ? String(guard.mainHandItem.id) : 'minecraft:air';
      let currentHead = guard.headArmorItem ? String(guard.headArmorItem.id) : 'minecraft:air';

      let validWeapon = currentWeapon.startsWith('scguns:') || currentWeapon == 'simplyswords:hearthflame';
      if (!validWeapon || !currentHead.startsWith('scguns:')) {
        if (isPaladin) {
          guard.setHeadArmorItem('scguns:diamond_steel_helmet');
          guard.setChestArmorItem('scguns:diamond_steel_chestplate');
          guard.setLegsArmorItem('scguns:diamond_steel_leggings');
          guard.setFeetArmorItem('scguns:diamond_steel_boots');

          guard.setMainHandItem('simplyswords:hearthflame');
          guard.setOffHandItem('minecraft:air');

          guard.potionEffects.add('minecraft:absorption', 999999, 4, false, false);
          guard.potionEffects.add('minecraft:resistance', 999999, 0, false, false);

          guard.mergeNbt({
            profession: 'mca:guard',
            Inventory: [
              { Slot: 0, id: 'simplyswords:hearthflame', count: 1 },
              { Slot: 2, id: 'scguns:diamond_steel_helmet', count: 1 },
              { Slot: 3, id: 'scguns:diamond_steel_chestplate', count: 1 },
              { Slot: 4, id: 'scguns:diamond_steel_leggings', count: 1 },
              { Slot: 5, id: 'scguns:diamond_steel_boots', count: 1 }
            ],
            ArmorDropChances: [0.0, 0.0, 0.0, 0.0],
            HandDropChances: [0.0, 0.0]
          });
        } else {
          let primaryGun = isElite ? 'scguns:combat_shotgun' : (isSniper ? 'scguns:niami' : 'scguns:fencer_carabine');
          let primaryAmmo = isElite ? 'scguns:buckshot' : (isSniper ? 'minecraft:arrow' : 'scguns:standard_bullet');
          let meleeBayonet = isElite ? 'scguns:diamond_steel_bayonet' : 'scguns:anthralite_bayonet';

          let helmetId = isElite ? 'scguns:diamond_steel_helmet' : 'scguns:anthralite_helmet';
          let chestId = isElite ? 'scguns:diamond_steel_chestplate' : 'scguns:anthralite_chestplate';
          let legsId = isElite ? 'scguns:diamond_steel_leggings' : 'scguns:anthralite_leggings';
          let bootsId = isElite ? 'scguns:diamond_steel_boots' : 'scguns:anthralite_boots';

          guard.setHeadArmorItem(helmetId);
          guard.setChestArmorItem(chestId);
          guard.setLegsArmorItem(legsId);
          guard.setFeetArmorItem(bootsId);

          guard.setMainHandItem(primaryGun);
          guard.setOffHandItem(primaryAmmo);

          guard.mergeNbt({
            profession: 'mca:guard',
            Inventory: [
              { Slot: 0, id: primaryGun, count: 1 },
              { Slot: 1, id: meleeBayonet, count: 1 },
              { Slot: 2, id: helmetId, count: 1 },
              { Slot: 3, id: chestId, count: 1 },
              { Slot: 4, id: legsId, count: 1 },
              { Slot: 5, id: bootsId, count: 1 },
              { Slot: 6, id: primaryAmmo, count: 64 }
            ],
            ArmorDropChances: [0.0, 0.0, 0.0, 0.0],
            HandDropChances: [0.0, 0.0]
          });
        }
      }
    });
  }

  // 2. Боевой ИИ стражи (каждые 5 тиков)
  if (tick % 5 !== 0) return;

  let hostileKeywords = /(zombie|skeleton|creeper|spider|pillager|vindicator|evoker|ravager|witch|phantom|drowned|husk|stray|bogged|blaze|ghast|piglin|hoglin|slime|magma_cube|enderman|silverfish|endermite|guardian|warden|wither|born_in_chaos|cataclysm|hollowmarch|luminous_monsters|raidsenhanced|illagerinvasion|creeperoverhaul|endermanoverhaul|spider_overhaul)/;

  event.server.entities.forEach(guard => {
    let type = String(guard.type);
    if (type != 'mca:male_villager' && type != 'mca:female_villager') return;
    if (!guard.isAlive() || !guard.tags.contains('mca_class_assigned')) return;

    let isPaladin = guard.tags.contains('mca_paladin_guard');
    let isElite = guard.tags.contains('mca_elite_guard');
    let isSniper = guard.tags.contains('mca_sniper_guard');

    let range = isPaladin ? 18.0 : (isSniper ? 32.0 : (isElite ? 14.0 : 24.0));
    let box = guard.boundingBox.inflate(range);
    let nearby = guard.level.getEntities(guard, box);
    let target = null;
    let bestDist = 9999.0;

    nearby.forEach(mob => {
      if (!mob.isAlive() || !mob.isLiving()) return;
      let mobType = String(mob.type);
      if (mobType.startsWith('mca:') || mobType == 'minecraft:player' || mobType == 'minecraft:iron_golem') return;
      if (!mobType.match(hostileKeywords)) return;
      if (!guard.hasLineOfSight(mob)) return;

      let ddx = mob.x - guard.x;
      let ddy = mob.y - guard.y;
      let ddz = mob.z - guard.z;
      let d = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);

      if (bestDist > d) {
        bestDist = d;
        target = mob;
      }
    });

    if (isPaladin) {
      if (!target) return;

      let dx = target.x - guard.x;
      let dz = target.z - guard.z;
      let horizDist = Math.sqrt(dx * dx + dz * dz) || 1;

      if (horizDist > 2.4) {
        guard.navigation.moveTo(target.x, target.y, target.z, 1.25);
      } else {
        let lastMelee = guard.persistentData.getLong('lastMeleeHit');
        if ((tick - lastMelee) >= 18) {
          guard.persistentData.putLong('lastMeleeHit', tick);

          let yaw = (Math.atan2(dz, dx) * 180.0 / Math.PI) - 90.0;
          guard.yaw = yaw;
          guard.swing();
          guard.playSound('minecraft:item.firecharge.use', 0.9, 1.1);
          guard.level.spawnParticles('minecraft:flame', true, target.x, target.y + 1.0, target.z, 0.35, 0.4, 0.35, 12, 0.04);

          target.attack(12.0);
          target.igniteForSeconds(4);
          target.knockback(0.65, -dx / horizDist, -dz / horizDist);
        }
      }
      return;
    }

    let currentWeapon = guard.mainHandItem ? String(guard.mainHandItem.id) : '';
    if (!currentWeapon.startsWith('scguns:')) return;

    let primaryGun = isElite ? 'scguns:combat_shotgun' : (isSniper ? 'scguns:niami' : 'scguns:fencer_carabine');
    let primaryAmmo = isElite ? 'scguns:buckshot' : (isSniper ? 'minecraft:arrow' : 'scguns:standard_bullet');
    let meleeBayonet = isElite ? 'scguns:diamond_steel_bayonet' : 'scguns:anthralite_bayonet';

    if (!target) {
      if (currentWeapon != primaryGun) {
        guard.setMainHandItem(primaryGun);
        guard.setOffHandItem(primaryAmmo);
      }
      return;
    }

    let dx = target.x - guard.x;
    let dy = (target.y + 1.0) - (guard.y + 1.5);
    let dz = target.z - guard.z;
    let horizDist = Math.sqrt(dx * dx + dz * dz) || 1;

    // Ближний бой (штык-нож)
    if (3.5 > horizDist) {
      if (currentWeapon != meleeBayonet) {
        guard.setMainHandItem(meleeBayonet);
        guard.playSound('minecraft:item.armor.equip_iron', 1.0, 1.4);
      }

      if (horizDist > 1.8) {
        guard.navigation.moveTo(target.x, target.y, target.z, 1.15);
      }

      let lastMelee = guard.persistentData.getLong('lastMeleeHit');
      if ((tick - lastMelee) >= 15) {
        guard.persistentData.putLong('lastMeleeHit', tick);

        let yaw = (Math.atan2(dz, dx) * 180.0 / Math.PI) - 90.0;
        guard.yaw = yaw;
        guard.swing();
        guard.playSound('minecraft:entity.player.attack.sweep', 0.9, 1.3);

        let meleeDamage = isElite ? 8.0 : 5.5;
        target.attack(meleeDamage);
        target.knockback(0.45, -dx / horizDist, -dz / horizDist);
      }
      return;
    }

    // Дальний бой (многозарядный арбалет Niami / карабин / дробовик)
    if (currentWeapon != primaryGun) {
      guard.setMainHandItem(primaryGun);
      guard.setOffHandItem(primaryAmmo);
      guard.playSound('minecraft:item.armor.equip_chain', 1.0, 1.2);
    }

    let idealStopDist = isSniper ? 24.0 : (isElite ? 10.0 : 16.0);
    if (idealStopDist > horizDist) {
      guard.navigation.stop();
    }

    let cooldown = isSniper ? 40 : (isElite ? 35 : 22);
    let lastShot = guard.persistentData.getLong('lastGunShot');
    if (cooldown > (tick - lastShot)) return;

    guard.persistentData.putLong('lastGunShot', tick);
          let yaw = (Math.atan2(dz, dx) * 180.0 / Math.PI) - 90.0;
    let pitch = -(Math.atan2(dy, horizDist) * 180.0 / Math.PI);
    guard.yaw = yaw;
    guard.pitch = pitch;

    let muzzleX = guard.x + (dx / horizDist) * 0.9;
    let muzzleY = guard.y + 1.45;
    let muzzleZ = guard.z + (dz / horizDist) * 0.9;

    // Для арбалета Niami — щелчок спуска без огненной вспышки, для огнестрела — пламя и пороховой дым
    if (isSniper) {
      guard.playSound('minecraft:item.crossbow.shoot', 1.2, 0.95);
    } else {
      guard.level.spawnParticles('minecraft:flame', true, muzzleX, muzzleY, muzzleZ, 0.08, 0.08, 0.08, isElite ? 10 : 4, 0.02);
      guard.level.spawnParticles('minecraft:smoke', true, muzzleX, muzzleY, muzzleZ, 0.1, 0.1, 0.1, isElite ? 8 : 3, 0.03);
      guard.playSound('minecraft:entity.generic.explode', 0.45, isElite ? 1.4 : 1.9);
    }

    let steps = [0.2, 0.4, 0.6, 0.8, 1.0];
    steps.forEach(t => {
      let px = muzzleX + (target.x - muzzleX) * t;
      let py = muzzleY + ((target.y + 1.0) - muzzleY) * t;
      let pz = muzzleZ + (target.z - muzzleZ) * t;
      guard.level.spawnParticles('minecraft:crit', true, px, py, pz, 0.02, 0.02, 0.02, 1, 0.0);
    });

    let damage = isSniper ? 15.0 : (isElite ? 14.0 : 9.0);
    target.attack(damage);
    if (isElite) {
      target.knockback(0.8, -dx / horizDist, -dz / horizDist);
    }
  });
});

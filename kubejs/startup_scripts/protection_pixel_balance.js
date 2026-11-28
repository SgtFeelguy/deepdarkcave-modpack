ItemEvents.modification(event => {
  const applyStats = (id, slotName, armor, toughness, kbRes) => {
    event.modify(id, item => {
      item.setAttributeModifiersWithTooltip([
        {
          attribute: 'minecraft:generic.armor',
          modifier: {
            id: `balancepack:${slotName}_armor`,
            amount: armor,
            operation: 'add_value'
          },
          slot: slotName
        },
        {
          attribute: 'minecraft:generic.armor_toughness',
          modifier: {
            id: `balancepack:${slotName}_toughness`,
            amount: toughness,
            operation: 'add_value'
          },
          slot: slotName
        },
        {
          attribute: 'minecraft:generic.knockback_resistance',
          modifier: {
            id: `balancepack:${slotName}_kb`,
            amount: kbRes,
            operation: 'add_value'
          },
          slot: slotName
        }
      ]);
    });
  };

  // База каркаса (с учетом того, что игрок вставит бронепластины и получит еще +4..+7 брони сверху)
  const statsTable = {
    iron:  { head: [2, 1.0, 0.0],  chest: [6, 1.5, 0.05], legs: [5, 1.0, 0.0],  feet: [2, 0.5, 0.0]  }, // База 15 + пластины (~4) = ~19 брони
    brass: { head: [3, 1.5, 0.05], chest: [7, 2.5, 0.05], legs: [5, 2.0, 0.05], feet: [3, 1.0, 0.05] }, // База 18 + пластины (~5) = ~23 брони
    alloy: { head: [4, 2.5, 0.1],  chest: [7, 3.0, 0.1],  legs: [5, 2.5, 0.1],  feet: [4, 2.0, 0.1]  }  // База 20 + пластины (~6-7) = ~26-27 брони
  };

  const alloyKeywords = /(breaker|hammer|hellsnake|lancer|nightdemon|prism|typhoon|tosaki|alloy)/;
  const brassKeywords = /(bloodprisoner|closed|magnetic|pioneer|plague|worker|brass)/;

  Ingredient.of(/^protection_pixel:.*/).itemIds.forEach(id => {
    // Пропускаем пластины (они сохраняют свой родной бонус при вставке), модули и расходники
    if (id.match(/(plate|lining|kit|device|booster|wing|grenade|grende|rod|shield|lock|hook|sheet|jet|sock|exoskeleton|susp|tank|platform|reactor|cannon|hanger|fiber)/)) {
      return;
    }

    let slot = '';
    if (id.match(/(helmet|mask|visor|goggles|head|hood|falconnest|nightdemon|tosakihelmet|worker|plague|pioneer|bloodprisoner|closed|magnetic|breaker|hammer|hellsnake|lancer|prism|typhoon)/) && !id.match(/(chest|leg|boot|foot|plate|arm)/)) {
      slot = 'head';
    }
    if (id.match(/(chest|armor|vest|body|rig|tosakichest|linkplatechest)/)) {
      slot = 'chest';
    } else if (id.match(/(leg|greaves|pants|tosakileg|linkplateleg)/)) {
      slot = 'legs';
    } else if (id.match(/(boot|foot|feet|shoes|linkplateboot)/)) {
      slot = 'feet';
    } else if (slot === '') {
      return;
    }

    let tier = 'iron';
    if (id.match(alloyKeywords)) {
      tier = 'alloy';
    } else if (id.match(brassKeywords)) {
      tier = 'brass';
    }

    const [armor, tough, kb] = statsTable[tier][slot];
    applyStats(id, slot, armor, tough, kb);
  });
});

StartupEvents.registry('block', event => {
  event.create('armored_vault', 'entity')
    .displayName('Бронированный отсек боеприпасов')
    .soundType('metal')
    .hardness(8.0)
    .resistance(1200.0)
    .requiresTool(true)
    .tagBlock('minecraft:mineable/pickaxe')
    .tagBlock('minecraft:needs_iron_tool')
    .texture('create:block/industrial_iron_block')
    .entity(builder => {
      builder.itemHandler(54);
    });
});

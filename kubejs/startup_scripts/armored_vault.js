// =========================================================================
// РЕГИСТРАЦИЯ БРОНИРОВАННОГО ХРАНИЛИЩА БОЕПРИПАСОВ (KubeJS 7 / 1.21.1)
// =========================================================================
StartupEvents.registry('block', event => {
  event.create('armored_vault')
    .displayName('Бронированный отсек боеприпасов')
    .soundType('metal')
    .hardness(8.0)
    .resistance(1200.0)
    .requiresTool(true)
    .tagBlock('minecraft:mineable/pickaxe')
    .tagBlock('minecraft:needs_iron_tool')
    .texture('create:block/industrial_iron_block')
    .blockEntity(be => {
      be.inventory(9, 6); // 54 слота, совместим с воронками и конвейерами Create
      be.rightClickOpensInventory();
    });
});

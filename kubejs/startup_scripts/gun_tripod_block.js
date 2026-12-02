// =========================================================================
// РЕГИСТРАЦИЯ БЛОКА ОРУЖЕЙНОЙ ТРЕНОГИ С ГОРИЗОНТАЛЬНЫМ ПОВОРОТОМ (KubeJS 7)
// =========================================================================
StartupEvents.registry('block', event => {
  event.create('gun_tripod')
    .displayName('Оружейная тренога')
    .soundType('metal')
    .hardness(2.5)
    .resistance(6.0)
    .notSolid()
    .defaultCutout()
    .property(BlockProperties.HORIZONTAL_FACING)
    .box(1, 0, 1, 15, 10, 15)
    .tagBlock('minecraft:mineable/pickaxe');
});

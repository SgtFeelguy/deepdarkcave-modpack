// =========================================================================
// РЕГИСТРАЦИЯ БЛОКА ОРУЖЕЙНОЙ ТРЕНОГИ (KubeJS 7 / NeoForge 1.21.1)
// =========================================================================
StartupEvents.registry('block', event => {
  event.create('gun_tripod')
    .displayName('Оружейная тренога')
    .soundType('metal')
    .hardness(2.5)
    .resistance(6.0)
    .notSolid()
    .defaultCutout()
    .horizontalPlacement()
    .box(1, 0, 1, 15, 10, 15)
    .tagBlock('minecraft:mineable/pickaxe');
});

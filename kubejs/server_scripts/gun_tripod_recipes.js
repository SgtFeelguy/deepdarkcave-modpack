// =========================================================================
// РЕЦЕПТ ОРУЖЕЙНОЙ ТРЕНОГИ (2 стальные шестерни + 3 пластины + 3 стержня)
// =========================================================================
ServerEvents.recipes(event => {
  event.shaped('kubejs:gun_tripod', [
    ' G ',
    'PPP',
    'RGR'
  ], {
    G: '#c:gears/steel',     // 2 стальные шестерни (TFMG / Create)
    P: 'create:iron_sheet',  // 3 железные пластины Create
    R: '#c:rods/iron'        // 3 металлических стержня (Create Additions / TFMG)
  });

  // Запасной рецепт, если в теге #c:rods/iron или #c:gears/steel используются прямые ID модов
  event.shaped('kubejs:gun_tripod', [
    ' G ',
    'PPP',
    'R R'
  ], {
    G: 'tfmg:steel_cogwheel',
    P: 'create:iron_sheet',
    R: 'createaddition:iron_rod'
  });
});

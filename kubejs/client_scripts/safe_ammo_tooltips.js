ItemEvents.modifyTooltips(event => {
  event.add([
    'kubejs:armored_vault',
    'sophisticatedstorage:netherite_chest',
    'sophisticatedstorage:netherite_barrel'
  ], [
    '§a✔ Взрывозащищённая боеукладка',
    '§7Безопасно хранит порох, патроны и снаряды (не детонирует от огня и пуль)'
  ]);
});

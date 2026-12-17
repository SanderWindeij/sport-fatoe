'use strict';
/* Sport Fatoe – kant-en-klare programma's en de oefeningenbibliotheek met bewegingspatronen.
   Dit is alleen een sjabloon: bij kiezen wordt een eigen, bewerkbare kopie gemaakt. */

const PATTERNS = ['Squat', 'Hinge', 'Lunge', 'Verticale push', 'Horizontale push', 'Verticale pull', 'Horizontale pull', 'Carry', 'Rotatie', 'Anti-rotatie'];

// [naam, patroon, spiergroepen (eerste = hoofdgroep), kenmerken: d = dumbbells (dubbel volume), k = per kant, m = meters, s = seconden]
const EX_LIBRARY = [
  ['Goblet Squat', 'Squat', ['Benen', 'Core'], ''],
  ['Leg Press', 'Squat', ['Benen'], ''],
  ['Barbell Back Squat', 'Squat', ['Benen', 'Core'], ''],
  ['Front Squat', 'Squat', ['Benen', 'Core'], ''],
  ['Zercher Squat', 'Squat', ['Benen', 'Core'], ''],
  ['Glute Bridge', 'Hinge', ['Benen'], ''],
  ['Hip Thrust', 'Hinge', ['Benen'], ''],
  ['Romanian Deadlift', 'Hinge', ['Benen', 'Rug'], ''],
  ['Conventional Deadlift', 'Hinge', ['Rug', 'Benen'], ''],
  ['Step-up', 'Lunge', ['Benen'], 'k'],
  ['Split Squat', 'Lunge', ['Benen'], 'k'],
  ['Reverse Lunge', 'Lunge', ['Benen'], 'k'],
  ['Walking Lunge', 'Lunge', ['Benen'], 'k'],
  ['Bulgarian Split Squat', 'Lunge', ['Benen'], 'k'],
  ['Landmine Press', 'Verticale push', ['Schouders', 'Triceps'], 'k'],
  ['Dumbbell Shoulder Press', 'Verticale push', ['Schouders', 'Triceps'], 'd'],
  ['Overhead Press', 'Verticale push', ['Schouders', 'Triceps'], ''],
  ['Push Press', 'Verticale push', ['Schouders', 'Triceps', 'Benen'], ''],
  ['Incline Push-up', 'Horizontale push', ['Borst', 'Triceps'], ''],
  ['Chest Press Machine', 'Horizontale push', ['Borst', 'Triceps'], ''],
  ['Dumbbell Chest Press', 'Horizontale push', ['Borst', 'Triceps'], 'd'],
  ['Incline Dumbbell Chest Press', 'Horizontale push', ['Borst', 'Schouders', 'Triceps'], 'd'],
  ['Dumbbell Bench Press', 'Horizontale push', ['Borst', 'Triceps'], 'd'],
  ['Barbell Bench Press', 'Horizontale push', ['Borst', 'Triceps'], ''],
  ['Push-up', 'Horizontale push', ['Borst', 'Triceps', 'Core'], ''],
  ['Lat Pulldown', 'Verticale pull', ['Rug', 'Biceps'], ''],
  ['Assisted Pull-up', 'Verticale pull', ['Rug', 'Biceps'], ''],
  ['Pull-up', 'Verticale pull', ['Rug', 'Biceps'], ''],
  ['Chin-up', 'Verticale pull', ['Rug', 'Biceps'], ''],
  ['Seated Cable Row', 'Horizontale pull', ['Rug', 'Biceps'], ''],
  ['Dumbbell Row', 'Horizontale pull', ['Rug', 'Biceps'], 'k'],
  ['Barbell Row', 'Horizontale pull', ['Rug', 'Biceps'], ''],
  ['Chest-supported Row', 'Horizontale pull', ['Rug', 'Biceps'], 'd'],
  ['Farmer Carry', 'Carry', ['Core', 'Rug'], 'dm'],
  ['Suitcase Carry', 'Carry', ['Core'], 'km'],
  ['Waiter Walk', 'Carry', ['Schouders', 'Core'], 'km'],
  ['Overhead Carry', 'Carry', ['Schouders', 'Core'], 'm'],
  ['Standing Cable Rotation', 'Rotatie', ['Core'], 'k'],
  ['Russian Twist', 'Rotatie', ['Core'], ''],
  ['Cable Woodchop', 'Rotatie', ['Core'], 'k'],
  ['Landmine Rotation', 'Rotatie', ['Core'], ''],
  ['Pallof Press', 'Anti-rotatie', ['Core'], 'k'],
  ['Side Plank', 'Anti-rotatie', ['Core'], 'ks'],
  ['Overhead March', 'Anti-rotatie', ['Core'], 'k'],
  ['Pallof Press Walkout', 'Anti-rotatie', ['Core'], 'k'],
];
// Andere namen voor dezelfde oefening, zodat bestaande oefeningen niet dubbel worden aangemaakt.
const EX_ALIASES = {
  'Barbell Back Squat': ['Squat', 'Back Squat', 'Back Squats'],
  'Conventional Deadlift': ['Deadlift'],
  'Romanian Deadlift': ['RDL', 'Romanian Deadlift (RDL)'],
  'Barbell Bench Press': ['Bench Press'],
  'Overhead Press': ['OHP', 'Military Press'],
  'Lat Pulldown': ['Lat Pull Down', 'Lat Pull-down'],
  'Dumbbell Shoulder Press': ['Seated Shoulder Press DB', 'DB Shoulder Press', 'Shoulder Press DB'],
  'Dumbbell Chest Press': ['DB Chest Press'],
  'Incline Dumbbell Chest Press': ['Incline DB Chest Press', 'Incline DB Press'],
  'Dumbbell Bench Press': ['DB Bench Press'],
  'Dumbbell Row': ['DB Row'],
  'Farmer Carry': ["Farmer's Carry", 'Farmers Carry', 'Farmer Walk'],
  'Pull-up': ['Pull Up', 'Pullup'],
  'Push-up': ['Push Up', 'Pushup'],
  'Chin-up': ['Chin Up'],
};

// [oefening, sets, min, max]
const PROGRAM_CATALOG = [
  {
    key: '7mp', name: '7 Movement Patterns', sub: '4 dagen · 5 oefeningen per dag · herhalen',
    days: [
      { name: 'Squat & verticale pull', focus: 'Benen, rug en schouders', ex: [
        ['Barbell Back Squat', 3, 6, 8], ['Lat Pulldown', 3, 8, 12], ['Hip Thrust', 3, 10, 12],
        ['Dumbbell Shoulder Press', 3, 8, 12], ['Farmer Carry', 3, 30, 40]] },
      { name: 'Hinge & horizontale push', focus: 'Hamstrings, billen, borst en core', ex: [
        ['Romanian Deadlift', 3, 6, 8], ['Dumbbell Chest Press', 3, 8, 10], ['Goblet Squat', 3, 10, 12],
        ['Assisted Pull-up', 3, 6, 10], ['Cable Woodchop', 3, 10, 12]] },
      { name: 'Lunge & horizontale pull', focus: 'Eenzijdige kracht, rug en stabiliteit', ex: [
        ['Reverse Lunge', 3, 8, 10], ['Barbell Row', 3, 8, 10], ['Glute Bridge', 3, 12, 15],
        ['Incline Dumbbell Chest Press', 3, 10, 12], ['Suitcase Carry', 3, 30, 30]] },
      { name: 'Hinge & verticale push', focus: 'Achterketen, schouders en core', ex: [
        ['Conventional Deadlift', 3, 5, 6], ['Overhead Press', 3, 6, 8], ['Walking Lunge', 3, 10, 10],
        ['Seated Cable Row', 3, 10, 12], ['Pallof Press', 3, 12, 12]] },
    ],
  },
];

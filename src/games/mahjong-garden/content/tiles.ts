export const SET_IDS = ['critters', 'garden', 'treats', 'toys'] as const
export type SetId = (typeof SET_IDS)[number]

export interface Picture {
  emoji: string
  name: string
}
export interface TileSet {
  name: string
  /** The tile's top, and its coloured back. */
  top: string
  back: string
  pictures: readonly Picture[]
}

const pictures = (list: string): readonly Picture[] =>
  list.split(',').map((entry) => {
    const [emoji, ...name] = entry.trim().split(' ')
    return { emoji, name: name.join(' ') }
  })

/** The first ones are used most, so they are the easiest to tell apart. */
export const TILE_SETS: Readonly<Record<SetId, TileSet>> = {
  critters: {
    name: 'Critters', top: '#fffaf0', back: '#3f9d6b',
    pictures: pictures(`🐶 dog, 🐸 frog, 🐷 pig, 🐙 octopus, 🐝 bee, 🦊 fox, 🐼 panda, 🐧 penguin, 🦄 unicorn, 🐢 turtle, 🐰 rabbit, 🐵 monkey, 🦁 lion, 🐠 fish, 🐞 ladybird, 🐮 cow,
      🦉 owl, 🐳 whale, 🐱 cat, 🦀 crab, 🐨 koala, 🐔 hen, 🐘 elephant, 🐌 snail, 🐭 mouse, 🦜 parrot, 🐯 tiger, 🦔 hedgehog, 🦒 giraffe, 🐍 snake, 🦩 flamingo, 🐻 bear, 🦆 duck, 🦥 sloth, 🐹 hamster, 🐊 crocodile`),
  },
  garden: {
    name: 'Garden', top: '#fdfff2', back: '#d8567f',
    pictures: pictures(`🌻 sunflower, 🍓 strawberry, 🍄 mushroom, 🌵 cactus, 🍇 grapes, 🥕 carrot, 🌷 tulip, 🍋 lemon, 🍉 melon, 🌲 fir tree, 🍌 banana, 🍁 maple leaf, 🌽 corn, 🍒 cherries, 🥝 kiwi, 🎃 pumpkin,
      🌴 palm tree, 🥦 broccoli, 🍍 pineapple, 🍀 clover, 🍆 eggplant, 🥥 coconut, 🌹 rose, 🌈 rainbow, 🍊 orange, 🌸 blossom, 🥑 avocado, 🐛 caterpillar, 🍎 apple, 🌾 wheat, 🧅 onion, 🍐 pear, 🥒 cucumber, 🌼 daisy, 💧 water drop, 🍅 tomato`),
  },
  treats: {
    name: 'Treats', top: '#fff7fb', back: '#8b5bd6',
    pictures: pictures(`🍩 donut, 🍕 pizza, 🍭 lollipop, 🍔 burger, 🍦 ice cream, 🥨 pretzel, 🧁 cupcake, 🍣 sushi, 🍿 popcorn, 🥐 croissant, 🍬 candy, 🌮 taco, 🍪 cookie, 🍟 fries, 🎂 cake, 🧀 cheese,
      🍫 chocolate, 🌭 hot dog, 🧃 juice, 🥞 pancakes, 🍡 dango, 🥚 egg, 🍯 honey, 🍤 shrimp, 🧇 waffle, 🥤 soda, 🍙 rice ball, 🍮 pudding, 🥪 sandwich, 🍵 tea, 🍨 sundae, 🥧 pie, 🍝 spaghetti, 🥛 milk, 🥗 salad, 🍞 bread`),
  },
  toys: {
    name: 'Toys', top: '#f7fbff', back: '#2f7fc4',
    pictures: pictures(`🚗 car, 🎈 balloon, 🚀 rocket, 🧸 teddy, ⚽ football, 🎁 present, 🤖 robot, 🎸 guitar, 👑 crown, 🚂 train, 🧩 puzzle, 🎨 paint, 🥁 drum, 🚁 helicopter, 🔑 key, 🏀 basketball,
      💎 gem, 🎲 die, 🚜 tractor, 🪁 kite, 👻 ghost, 🎺 trumpet, ⛵ boat, 🧦 socks, 🎯 target, 🚲 bike, 🔔 bell, 🎩 top hat, 🧶 yarn, 🚌 bus, 🎹 piano, ⏰ clock, 👟 shoe, 🎾 tennis ball, 🪀 yo-yo, 🌍 globe`),
  },
}

const games = [
  {
    slug: "dead-air",
    title: "Dead Air",
    place: "WSKT-TV",
    blurb: "Hold the control room of a shuttered television station. Watch the feeds, seal the studio, and keep the signal from answering back.",
  },
  {
    slug: "alderbrook",
    title: "Night Shift at Alderbrook Observatory",
    place: "Alderbrook Observatory",
    blurb: "A mountain observatory after the last tour. Track what moves between the dome, the halls, and the office doors.",
  },
  {
    slug: "tallows",
    title: "Lights Out at Tallow's",
    place: "Tallow's Theatre",
    blurb: "One night at a candlelight theatre. Keep the desk, the dark, and the performers from going out before morning.",
  },
  {
    slug: "mothglass",
    title: "The Mothglass Parlour",
    place: "Mothglass Parlour",
    blurb: "A moth-collection tea house. Vela, Bram, Pip, and the Curator still walk their routes after the lamps are lowered.",
  },
  {
    slug: "moth-moon",
    title: "Midnight at the Moth & Moon",
    place: "Moth & Moon Diner",
    blurb: "Route 9, closed since 1974. She sees the light. Watch the cameras, spare the power, and do not linger in the doorway.",
  },
  {
    slug: "lullaby-lanes",
    title: "Lullaby Lanes",
    place: "Lullaby Lanes",
    blurb: "A dead bowling alley with a night shift still on the rota. The lanes are quiet until something starts keeping score.",
  },
  {
    slug: "gilded-gull",
    title: "Night Watch at the Gilded Gull",
    place: "The Gilded Gull",
    blurb: "A fog-drowned seaside arcade. Tide, power, and the machines on the floor all have their own idea of closing time.",
  },
  {
    slug: "midnight-menagerie",
    title: "Midnight Menagerie",
    place: "Marlowe's Museum of Automata",
    blurb: "Four clockwork exhibits want to finish the waltz. Ration the generator and do not let the show reach the office.",
  },
  {
    slug: "drowned-lantern",
    title: "The Drowned Lantern",
    place: "Gannet Rock Lighthouse",
    blurb: "A chowder house built into a lighthouse. Old Wick, Mur, and Bellow still keep hours the restaurant no longer admits.",
  },
];

const grid = document.querySelector("#games");

for (const game of games) {
  const card = document.createElement("a");
  card.className = "card";
  card.href = `./games/${game.slug}/`;
  card.innerHTML = `
    <p class="place">${game.place}</p>
    <h2>${game.title}</h2>
    <p>${game.blurb}</p>
    <span>Take the shift</span>
  `;
  grid.appendChild(card);
}

export const CURIOSITY_FACTS = [
  {
    category: "Space",
    title: "A Venus day outlasts its year",
    fact: "Venus takes about 243 Earth days to rotate once, but only about 225 Earth days to orbit the Sun.",
    source: "NASA · Venus facts",
    url: "https://science.nasa.gov/venus/venus-facts/",
  },
  {
    category: "Space",
    title: "The Moon is slowly moving away",
    fact: "Laser measurements show the Moon is receding from Earth by roughly 3.8 centimetres each year.",
    source: "NASA · Moon facts",
    url: "https://science.nasa.gov/moon/facts/",
  },
  {
    category: "Space",
    title: "Saturn is less dense than water",
    fact: "Saturn's average density is lower than water's; the comparison is theoretical because no ocean could hold a planet-sized Saturn.",
    source: "NASA · Saturn facts",
    url: "https://science.nasa.gov/saturn/facts/",
  },
  {
    category: "Space",
    title: "Mars has a colossal volcano",
    fact: "Olympus Mons rises about 22 kilometres above the surrounding plains, making it the tallest volcano known in the Solar System.",
    source: "NASA · Mars facts",
    url: "https://science.nasa.gov/mars/facts/",
  },
  {
    category: "Space",
    title: "Neptune's winds can exceed 2,000 km/h",
    fact: "Some winds on Neptune reach around 2,000 kilometres per hour—faster than the speed of sound in Earth's atmosphere.",
    source: "NASA · Neptune facts",
    url: "https://science.nasa.gov/neptune/facts/",
  },
  {
    category: "Earth",
    title: "Earth's English name has different roots",
    fact: "Unlike the other planets, Earth's English name does not come from Greek or Roman mythology; it comes from Old English and Germanic words for ground.",
    source: "NASA · Earth facts",
    url: "https://science.nasa.gov/earth/facts/",
  },
  {
    category: "Animals",
    title: "An octopus has three hearts",
    fact: "Octopuses have three hearts and blue blood—two traits that help make their biology so unusual.",
    source: "Smithsonian Magazine · Octopus facts",
    url: "https://www.smithsonianmag.com/science-nature/ten-wild-facts-about-octopuses-they-have-three-hearts-big-brains-and-blue-blood-7625828/",
  },
  {
    category: "Ocean",
    title: "Seal whiskers can sense moving prey",
    fact: "Researchers think seals can use their whiskers to feel vibrations left by swimming prey; blind seals have also been observed hunting successfully.",
    source: "NOAA Fisheries · Sea life facts",
    url: "https://www.fisheries.noaa.gov/national/outreach-and-education/fun-facts-about-sea-life",
  },
  {
    category: "Ocean",
    title: "Fish keep a record of their age",
    fact: "Scientists can estimate a fish's age by counting growth rings on its scales or ear bones.",
    source: "NOAA Fisheries · Sea life facts",
    url: "https://www.fisheries.noaa.gov/national/outreach-and-education/fun-facts-about-sea-life",
  },
  {
    category: "Ocean",
    title: "A deep-sea sponge can be minivan-sized",
    fact: "The largest known sponge described by NOAA is about the size of a minivan and was found 2,130 metres below the surface.",
    source: "NOAA Ocean Exploration · Ocean facts",
    url: "https://oceanexplorer.noaa.gov/ocean-facts/",
  },
  {
    category: "Ocean",
    title: "Some deep-sea corals live for millennia",
    fact: "Some deep-sea coral colonies can survive for thousands of years, making them among the oldest known colonial organisms.",
    source: "NOAA Ocean Exploration · Ocean facts",
    url: "https://oceanexplorer.noaa.gov/ocean-facts/",
  },
  {
    category: "Earth science",
    title: "Chile recorded the largest earthquake",
    fact: "The largest earthquake recorded worldwide was magnitude 9.5 in Chile on May 22, 1960.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
  {
    category: "Earth science",
    title: "The fastest earthquake wave arrives first",
    fact: "P waves are the fastest seismic waves, so they are the first earthquake waves to reach a location.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
  {
    category: "Earth science",
    title: "The San Andreas Fault moves about as fast as nails grow",
    fact: "USGS estimates average motion across the San Andreas Fault Zone at about 56 millimetres per year over the past three million years—roughly the pace of fingernail growth.",
    source: "USGS · Earthquake facts",
    url: "https://www.usgs.gov/programs/earthquake-hazards/cool-earthquake-facts",
  },
] as const;

export function nextCuriosityIndex(
  currentIndex: number,
  total: number,
  random: () => number = Math.random,
): number {
  if (total <= 1) return 0;
  const current = ((Math.trunc(currentIndex) % total) + total) % total;
  const sample = Math.min(0.9999999999999999, Math.max(0, random()));
  const alternate = Math.floor(sample * (total - 1));
  return alternate >= current ? alternate + 1 : alternate;
}
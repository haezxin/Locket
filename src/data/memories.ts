export interface LocketPhoto {
  id: 'left' | 'right';
  title: string;
  date: string;
  caption: string;
  /** Optional: replace with '/photos/left.jpg' to use your own photo */
  imageUrl?: string;
  theme: 'golden-hour' | 'starlit-walk';
}

export interface VinylMemory {
  id: string;
  trackNumber: string;
  title: string;
  subtitle: string;
  date: string;
  durationLabel: string;
  sleeveColor: string;
  accentColor: string;
  labelColor: string;
  artworkStyle: 'sunset' | 'rain' | 'starlight' | 'botanical' | 'autumn' | 'moonlight';
  melodyIndex: number;
  /** Optional: replace with '/audio/track-01.mp3' to use your own music file */
  audioUrl?: string;
  letter: {
    salutation: string;
    heading: string;
    paragraphs: string[];
    signoff: string;
  };
}

export const LOCKET_PHOTOS: [LocketPhoto, LocketPhoto] = [
  {
    id: 'left',
    title: 'Lover, You Should’ve Come Over',
    date: 'Us',
    caption: 'Click to step inside this memory',
    imageUrl: '/photos/left.jpg',
    theme: 'golden-hour',
  },
  {
    id: 'right',
    title: 'Always Holding On',
    date: 'Us',
    caption: 'Click to step inside this memory',
    imageUrl: '/photos/right.jpg',
    theme: 'starlit-walk',
  },
];

export const VINYL_RECORDS: VinylMemory[] = [
  {
    id: 'vinyl-01',
    trackNumber: 'SIDE A · 01',
    title: 'Yellow',
    subtitle: 'Coldplay',
    date: 'Chapter I',
    durationLabel: '4:29',
    sleeveColor: '#5c4214',
    accentColor: '#f0c965',
    labelColor: '#dca640',
    artworkStyle: 'sunset',
    melodyIndex: 0,
    audioUrl: '/audio/yellow.mp3',
    letter: {
      salutation: 'My Constant,',
      heading: 'Since 2020, Into 2027',
      paragraphs: [
        '2026 has just come to a close, yet I am still in love with the same person I have loved since 2020. Here we are, stepping into another year together as 2027 opens new chapters in our lives. I am beyond happy—and deeply fortunate—to still have you in my life. Words cannot fully express how much I have cherished every single moment this year has brought us. I wish us both success in the new year, and I look forward to many more memories and moments of making love with you. I will continue to yearn for you, my constant.',
      ],
      signoff: 'Always yours,',
    },
  },
  {
    id: 'vinyl-02',
    trackNumber: 'SIDE A · 02',
    title: 'Best Part',
    subtitle: 'H.E.R.',
    date: 'Chapter II',
    durationLabel: '3:29',
    sleeveColor: '#22353d',
    accentColor: '#d9c598',
    labelColor: '#6d919e',
    artworkStyle: 'rain',
    melodyIndex: 1,
    audioUrl: '/audio/best-part.mp3',
    letter: {
      salutation: 'My Love,',
      heading: 'Happy New Year, My Favorite Plot Twist',
      paragraphs: [
        "Happy New Year, my love. You made my year a million times better than I ever expected, bringing out thousands of emotions I still cannot quite grasp—all in the best way, of course. Thank you for the plot twist, baby. You have made everything better, leaving me wanting even more of you. Even from afar, you make me crave you intensely and feel so much. Truly, you drive me crazy, and I want you so deeply. I love you always, in all ways, my love. Here's to many more memories with you in the year ahead.",
      ],
      signoff: 'Always, in all ways,',
    },
  },
  {
    id: 'vinyl-03',
    trackNumber: 'SIDE A · 03',
    title: 'Until I Found You',
    subtitle: 'Stephen Sanchez',
    date: 'Chapter III',
    durationLabel: '2:57',
    sleeveColor: '#1b2038',
    accentColor: '#f0cf85',
    labelColor: '#4c5b8c',
    artworkStyle: 'starlight',
    melodyIndex: 2,
    audioUrl: '/audio/until-i-found-you.mp3',
    letter: {
      salutation: 'Baby,',
      heading: 'So Proud of Who You Have Become',
      paragraphs: [
        "I hope you know how proud I am of the person you have become this year, and how lucky I am to have you. You never fail to amaze me with your charm and all the ways you have grown. I love you with all that I am, baby. Never doubt how far you have come, or how clearly you have proven to yourself that you are capable of even more. We are nearly at a new milestone in our lives, and I hope we continue to be each other's pillar, strength, and rock. Do not forget to appreciate yourself for everything you have managed to push through, and keep moving forward. I love you.",
      ],
      signoff: 'With all that I am,',
    },
  },
  {
    id: 'vinyl-04',
    trackNumber: 'SIDE B · 04',
    title: 'Die With A Smile',
    subtitle: 'Bruno Mars',
    date: 'Chapter IV',
    durationLabel: '4:11',
    sleeveColor: '#293b2c',
    accentColor: '#dfc382',
    labelColor: '#6d8c68',
    artworkStyle: 'botanical',
    melodyIndex: 3,
    audioUrl: '/audio/die-with-a-smile.mp3',
    letter: {
      salutation: 'Mahal,',
      heading: 'More Moments in Each Other’s Arms',
      paragraphs: [
        "I wish to spend more time and memories with you this year, Mahal. More laplapan, touching, seks????, just basically more moments with you, mahal. I hope we can be together longer this year in each other's arms.",
      ],
      signoff: 'Yours,',
    },
  },
  {
    id: 'vinyl-05',
    trackNumber: 'SIDE B · 05',
    title: 'Photograph',
    subtitle: 'Ed Sheeran',
    date: 'Chapter V',
    durationLabel: '4:19',
    sleeveColor: '#61341d',
    accentColor: '#f2c179',
    labelColor: '#c96f3b',
    artworkStyle: 'autumn',
    melodyIndex: 4,
    audioUrl: '/audio/photograph.mp3',
    letter: {
      salutation: 'To My Only One,',
      heading: 'Til the End of Times',
      paragraphs: [
        "I just wanna say that I love you til the end of times. We've been together for so long na pero despite that my love for you did not change, it grew more and more. Let's continue loving each other's in our own ways. You're the only person I gave my all. I want you to take care of yourself and that for you to be safe always. I'll always love you.",
      ],
      signoff: 'Always loving you,',
    },
  },
  {
    id: 'vinyl-06',
    trackNumber: 'SIDE B · 06',
    title: 'Birds of a Feather',
    subtitle: 'Billie Eilish',
    date: 'Chapter VI',
    durationLabel: '3:30',
    sleeveColor: '#3f2230',
    accentColor: '#f3d494',
    labelColor: '#a65e73',
    artworkStyle: 'moonlight',
    melodyIndex: 5,
    audioUrl: '/audio/birds-of-a-feather.mp3',
    letter: {
      salutation: 'Minamahal Ko,',
      heading: 'Ikaw at Ikaw Lang Palagi',
      paragraphs: [
        "My love, my everything, happy new year again minamahal ko. sa pagtatapos ng taong ’to, although nasabi ko na lahat pero I'll say it again, mahal na mahal kita at patuloy pa rin kitang mamahalin sa mga susunod na taon. Ikaw at ikaw lang palagi. Again, happy new year, and cheers to the new year ahead of us. Mahal na mahal kita.",
      ],
      signoff: 'Mahal na mahal kita,',
    },
  },
];

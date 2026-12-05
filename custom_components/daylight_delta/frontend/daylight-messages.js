/** Daily notes: titles and bodies stay together; {time} is an unsigned duration. */

export const MESSAGE_POOLS = Object.freeze({
  increasing: [
    ["It's getting a little brighter", "Today you get to enjoy an extra {time} of daylight!"],
    ["Tiny victories count", "You've picked up another {time} of daylight today."],
    ["The sun is putting in the work", "Today's bonus:\n{time} more daylight."],
    ["The world just got a little brighter", "Enjoy your extra {time}."],
    ["A little more room to shine", "There's another {time} of daylight with your name on it."],
    ["Small steps, bright direction", "{time} more daylight today. Little gains add up."],
    ["Look who's making a comeback", "The daylight brought an extra {time}. Take the win."],
    ["Your daily bright spot", "An extra {time} of daylight is here. No productivity required."],
    ["More light, less hurry", "You've got {time} more daylight. Enjoy a moment at your own pace."],
    ["The sky is cheering you on", "Today's got {time} more daylight to offer."],
    ["Pocket-sized sunshine win", "Another {time} of daylight. A small reason to smile."],
    ["Onward and brighter", "Daylight has gained {time} today. We're moving in a good direction."],
    ["The light is gaining ground", "{time} more daylight today. Quiet progress is still progress."],
    ["Here's to little wins", "Today's extra {time} of daylight deserves a small celebration."],
    ["A brighter kind of bonus", "You get {time} more daylight today. No strings attached."],
    ["Make room for a smile", "The day has found another {time} of daylight for you."],
    ["The sun hasn't clocked out yet", "It's sticking around for an extra {time} today."],
    ["Bright things take their time", "Another {time} of daylight has arrived. One day at a time."],
    ["A little lift from the sky", "Enjoy {time} more daylight today. You don't have to earn it."],
    ["Today's tiny triumph", "We're up {time} of daylight. I'll happily cheer for that."],
  ],
  winter: [
    ["The Light Returns", "Today marks the turning point of the year.\nThe season of growing daylight begins."],
    ["We made it", "It's winter solstice. Take a breath.\nWe've reached the turn toward brighter days."],
    ["Upward from here", "Winter solstice is here.\nHere's to the daylight gaining ground again."],
    ["The comeback starts here", "Today is winter's turning point.\nThe light is on its way back."],
    ["A turn worth celebrating", "Happy winter solstice.\nBrighter days are on the horizon."],
    ["Stay stubborn, little sun", "Winter solstice marks a fresh turn.\nThe light isn't done with us."],
    ["Here's to the return", "We've arrived at winter solstice.\nLet's welcome the season of more light."],
    ["The year turns a corner", "Today is winter solstice.\nA small celebration for a big turning point."],
    ["Welcome back, daylight", "Winter solstice is our cue to cheer.\nThe light begins its next chapter."],
    ["A bright direction", "Happy winter solstice.\nNo need to rush. The seasons are turning toward the light."],
  ],
  summer: [
    ["Peak Sunshine", "Today is summer solstice, the year's daylight celebration.\nTake a moment to enjoy it."],
    ["Longest Day", "The sun is giving us everything it's got today.\nEnjoy it."],
    ["Maximum Daylight", "Today's the big one: summer solstice.\nEnjoy it your way."],
    ["Sunshine takes a bow", "Happy summer solstice.\nHere's to this glorious stretch of daylight."],
    ["The sky went all out", "Summer solstice is here.\nA day this bright deserves a little applause."],
    ["A toast to the sunshine", "It's summer solstice.\nRaise a glass of whatever you like and enjoy the light."],
    ["Today's a golden one", "Happy summer solstice.\nThere's no wrong way to celebrate a bright day."],
    ["Let the sunshine headline", "Summer solstice gets top billing today.\nTake a moment just for you."],
    ["The sun's big celebration", "We've reached summer solstice.\nHere's to daylight, fresh air, and doing things your way."],
    ["Enjoy the bright now", "It's summer solstice.\nNo grand plans needed. Being here is enough."],
  ],
  decreasing: [
    ["The light will be back before you know it", "The seasons are still moving.\nBrighter days are on their way."],
    ["Keep the faith", "The seasons keep turning.\nThe light always comes back."],
    ["One season at a time", "Every winter eventually becomes spring.\nYou can take today at your own pace."],
    ["We're banking sunlight memories", "Keep a bright moment in your pocket.\nThere's more light ahead."],
    ["Hang in there", "The days may wander, but the light always finds its way back."],
    ["Still plenty to root for", "The season is turning.\nI'm still firmly on your team."],
    ["Stay stubborn", "The calendar doesn't get to decide your mood.\nFind one little thing that makes today yours."],
    ["A little warmth goes a long way", "Be kind to yourself today.\nThe light will make its rounds again."],
    ["The long view is bright", "Seasons change. That's what they do.\nBrighter days will have their turn."],
    ["Keep a bright spot handy", "A good song, a warm drink, a friendly face.\nSmall joys count in every season."],
    ["You've got this season", "No need to tackle it all today.\nOne kind step is plenty."],
    ["The sun knows the way back", "The year's still turning.\nThere's a brighter chapter ahead."],
    ["A good day is still on the table", "Daylight isn't the only thing that makes a day shine.\nLeave room for something you enjoy."],
    ["Rooting for you, as usual", "Whatever the season brings, you deserve a little kindness today."],
    ["Make your own bright moment", "Call a friend. Play that song.\nYou're allowed a little joy, right now."],
    ["Let the seasons do their thing", "You don't have to race the calendar.\nThe light will come around again."],
    ["Keep going, gently", "Rest counts too.\nBrighter days can find you taking a breather."],
    ["A small rebellion called joy", "Do one thing today just because you like it.\nThe seasons can mind their own business."],
    ["Your spark is still yours", "The year is changing pace.\nYou get to choose yours."],
    ["More bright days to come", "This is one page, not the whole story.\nI'm rooting for your next good moment."],
  ],
  steady: [
    ["Holding steady", "Daylight is taking a breather today.\nYou're allowed to do the same."],
    ["Small joys still count", "The daylight hasn't changed today.\nThere's still room for a good moment."],
    ["No rush today", "We've got the same amount of daylight as yesterday.\nEnjoy a little of it your way."],
  ],
});

export const FOOTERS = Object.freeze([
  "Have a great day.\nRemember, you are awesome.\nDon't let the bastards grind you down!",
  "Have a great day.\nRemember, you are awesome.\nDon't let them grind you down!",
  "Keep your head up.\nYou've got this.",
  "Be kind to yourself today.\nYou're doing better than you think.",
  "Keep going.\nI'm rooting for you.",
  "Stay stubborn.\nThe darkness doesn't get the final vote.",
]);

export function selectDaily(pool, date, salt) {
  let hash = 2166136261;
  for (const character of `${date}:${salt}`) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return pool[hash % pool.length];
}

export function currentDate(hass, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: hass?.config?.time_zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

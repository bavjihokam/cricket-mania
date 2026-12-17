import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(120),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password is too long"),
  displayName: z.string().trim().min(2, "Full name must be at least 2 characters").max(60),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(24, "Username must be at most 24 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,18}$/, "Enter a valid mobile number")
    .optional()
    .or(z.literal("")),
  referralCode: z.string().trim().max(24).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required").max(72),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Alphanumeric and underscore only"),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,18}$/, "Enter a valid mobile number")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(220).optional().or(z.literal("")),
  favoriteTeam: z.string().trim().max(50).optional().or(z.literal("")),
  avatarColor: z.string().trim().max(20).optional().or(z.literal("")),
});

export const fantasyTeamSchema = z.object({
  matchId: z.string().trim().min(1, "Match is required"),
  teamId: z.string().trim().optional().or(z.literal("")),
  teamName: z.string().trim().min(2, "Team name is required").max(40),
  playerIds: z.array(z.string().trim().min(1)).length(11, "A fantasy team must have exactly 11 players"),
  captainId: z.string().trim().min(1, "Select a Captain"),
  viceCaptainId: z.string().trim().min(1, "Select a Vice-Captain"),
});

export const joinContestSchema = z.object({
  contestId: z.string().trim().min(1, "Contest ID is required"),
  fantasyTeamId: z.string().trim().min(1, "Select a fantasy team"),
  inviteCode: z.string().trim().max(20).optional().or(z.literal("")),
  couponCode: z.string().trim().max(32).optional().or(z.literal("")),
});

export const createPrivateContestSchema = z.object({
  matchId: z.string().trim().min(1),
  name: z.string().trim().min(3, "Contest name must be at least 3 characters").max(60),
  entryCoins: z.coerce.number().int().min(0).max(50000),
  maxParticipants: z.coerce.number().int().min(2).max(100),
  winnerCount: z.coerce.number().int().min(1).max(25),
  maxEntriesPerUser: z.coerce.number().int().min(1).max(6).default(1),
  isFlexible: z.boolean().optional().default(true),
});

export const adminContestSchema = z.object({
  matchId: z.string().trim().min(1),
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  category: z.enum(["PRACTICE", "SMALL_LEAGUE", "HEAD_TO_HEAD", "MEGA", "PRIVATE", "BEGINNER"]),
  entryCoins: z.coerce.number().int().min(0).max(100000),
  prizePoolCoins: z.coerce.number().int().min(0).max(5000000),
  maxParticipants: z.coerce.number().int().min(2).max(100000),
  winnerCount: z.coerce.number().int().min(1).max(50000),
  maxEntriesPerUser: z.coerce.number().int().min(1).max(15).default(3),
  guaranteed: z.boolean().optional().default(true),
  isFlexible: z.boolean().optional().default(false),
  autoClone: z.boolean().optional().default(true),
});

export const adminMatchSchema = z.object({
  tournamentId: z.string().trim().min(1),
  team1Id: z.string().trim().min(1),
  team2Id: z.string().trim().min(1),
  format: z.enum(["T20", "ODI", "TEST"]),
  status: z.enum(["UPCOMING", "LIVE", "COMPLETED", "CANCELLED"]).default("UPCOMING"),
  startTime: z.string().trim().min(1),
  venue: z.string().trim().min(2).max(120),
  pitchReport: z.string().trim().max(240).optional().or(z.literal("")),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  isDemoData: z.boolean().optional().default(false),
});

export const adminPlayerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  shortName: z.string().trim().min(2).max(30),
  realTeamId: z.string().trim().min(1),
  category: z.enum(["WK", "BAT", "AR", "BOWL"]),
  credits: z.coerce.number().min(5).max(15),
  battingStyle: z.string().trim().max(50).optional().or(z.literal("")),
  bowlingStyle: z.string().trim().max(50).optional().or(z.literal("")),
  isAvailable: z.boolean().optional().default(true),
  avatarUrl: z.string().trim().max(300).optional().or(z.literal("")),
});

export const adminWalletAdjustmentSchema = z.object({
  userId: z.string().trim().min(1),
  amount: z.coerce.number().int().refine((v) => v !== 0, "Adjustment amount cannot be zero"),
  coinBucket: z
    .enum(["availableCoins", "depositBalance", "winningsBalance", "promotionalCoins"])
    .default("winningsBalance"),
  reason: z.string().trim().min(5, "Audit reason must be at least 5 characters").max(300),
});

export const matchEventSchema = z.object({
  matchId: z.string().trim().min(1),
  playerId: z.string().trim().min(1),
  eventType: z.enum([
    "PLAYING_XI",
    "IMPACT_PLAYER",
    "BATTING_STATS",
    "BOWLING_STATS",
    "FIELDING_STATS",
    "FULL_PERFORMANCE",
  ]),
  runs: z.coerce.number().int().min(0).max(500).default(0),
  ballsFaced: z.coerce.number().int().min(0).max(600).default(0),
  fours: z.coerce.number().int().min(0).max(100).default(0),
  sixes: z.coerce.number().int().min(0).max(60).default(0),
  isOut: z.boolean().default(false),
  oversBowled: z.coerce.number().min(0).max(60).default(0),
  maidens: z.coerce.number().int().min(0).max(30).default(0),
  runsConceded: z.coerce.number().int().min(0).max(300).default(0),
  wickets: z.coerce.number().int().min(0).max(10).default(0),
  lbwBowled: z.coerce.number().int().min(0).max(10).default(0),
  dotBalls: z.coerce.number().int().min(0).max(360).default(0),
  catches: z.coerce.number().int().min(0).max(10).default(0),
  stumpings: z.coerce.number().int().min(0).max(10).default(0),
  runOutDirect: z.coerce.number().int().min(0).max(10).default(0),
  runOutAssisted: z.coerce.number().int().min(0).max(10).default(0),
  inPlayingXI: z.boolean().default(true),
  isImpactPlayer: z.boolean().default(false),
  reason: z.string().trim().min(3, "Provide a reason or source note").max(200),
});

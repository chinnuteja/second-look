/**
 * The second example: another invented person, in Bengaluru, with nothing new
 * to tell. What changed is one of the jobs. Facts only, as in example.ts.
 */
import type { Day, Person, Rejection } from "../engine/index.ts";
import { fromRows, type Row } from "./example.ts";

export const seatPerson: Person = {
  name: "Meera Iyer",
  years: 3,
  places: ["Bengaluru"],
  openToRemote: true,
  workCountries: ["IN"],
};

const BLR = "Bengaluru, India";
const REMOTE_IN = "Remote (India)";
const HYD = "Hyderabad, India";
const PUN = "Pune, India";
const MUM = "Mumbai, India";

// prettier-ignore
const ROWS: Row[] = [
  ["Backend Engineer", "Tamarisk", "stock counts for pharmacies", "backend", BLR, "hybrid", 3, "silent", 104, 5, 82],
  ["Software Engineer", "Coppersmith Lane", "repair bookings for garages", "fullstack", BLR, "onsite", 2, "silent", 103, 8, 71],
  ["Senior Backend Engineer", "Gullwing", "fares for ferry lines", "backend", REMOTE_IN, "remote", 6, "silent", 101, 4, "open"],
  ["Full Stack Engineer", "Paperboat Clinic", "queues for eye clinics", "fullstack", PUN, "onsite", 2, "silent", 100, 6, "open"],
  ["Backend Engineer", "Gongshift", "shift plans for hospitals", "backend", BLR, "hybrid", 3, "silent", 98, 3, 60],
  ["Platform Engineer", "Ironbark", "hosting for schools", "platform", BLR, "onsite", 5, "silent", 97, 4, "open"],
  ["Software Engineer", "Mango & Slate", "menus for canteens", "fullstack", BLR, "hybrid", 2, "silent", 97, 9, 66],
  ["Backend Engineer, Dispatch", "Lampwick", "delivery rounds for bakeries", "backend", BLR, "hybrid", 3, "silent", 96, 34, { closed: 60, reposted: 6 }, {
    finalRound: true,
    lead: "Lampwick plans the morning rounds for bakeries. Four thousand vans leave before sunrise, and each one needs the right bread in the right order.",
    work: ["Own the service that decides which van goes where", "Make replanning quick when a road is closed", "Sit with a dispatcher once a month, at 4am"],
    asks: ["Services that stay up through a daily rush", "Comfort with PostgreSQL and queues", "Clear writing, in documents and in code"],
  }],
  ["Data Engineer", "Rainshade", "crop records for growers", "data", HYD, "onsite", 3, "silent", 92, 5, "open"],
  ["Backend Engineer", "Cloverleaf Toll", "toll receipts for trucks", "backend", REMOTE_IN, "remote", 3, "silent", 90, 2, 57],
  ["Software Engineer, Payouts", "Kitewell", "wages for day workers", "backend", BLR, "hybrid", 3, "silent", 88, 19, "open", { interviewed: true }],
  ["Frontend Engineer", "Bluetile", "floor plans for builders", "frontend", BLR, "hybrid", 2, "silent", 87, 3, 49],
  ["Software Engineer", "Anthill Notes", "field notes for biologists", "fullstack", MUM, "onsite", 2, "silent", 84, 6, "open"],
  ["Backend Engineer", "Stepwell", "water meters for towns", "backend", BLR, "hybrid", 3, "silent", 82, 4, 44],
  ["Staff Engineer", "Harbour & Hill", "tea auctions", "backend", REMOTE_IN, "remote", 9, "silent", 80, 3, "open"],
  ["Full Stack Engineer", "Papaya Post", "greeting cards by mail", "fullstack", BLR, "onsite", 2, "silent", 79, 7, 52],
  ["Backend Engineer", "Nightmarket", "stall rents for markets", "backend", BLR, "hybrid", 3, "silent", 77, 5, { closed: 50, reposted: 12 }],
  ["Software Engineer", "Brasslamp", "ticket scans for museums", "backend", BLR, "hybrid", 2, "silent", 75, 4, 39],
  ["Machine Learning Engineer", "Monsoon Atlas", "flood maps for cities", "ml", BLR, "hybrid", 5, "silent", 72, 5, "open"],
  ["Backend Engineer", "Cardamom Row", "orders for spice traders", "backend", PUN, "hybrid", 3, "silent", 70, 6, "open"],
  ["Software Engineer", "Thistle & Thread", "looms for sari weavers", "fullstack", BLR, "hybrid", 2, "silent", 68, 8, 41],
  ["Backend Engineer, Search", "Lanternfish", "part numbers for workshops", "backend", BLR, "hybrid", 3, "silent", 66, 23, 30, { finalRound: true }],
  ["QA Engineer", "Redgate Rail", "platform signs for stations", "quality", BLR, "onsite", 2, "silent", 63, 3, 37],
  ["Backend Engineer", "Furrow & Kin", "loans for farm tools", "backend", REMOTE_IN, "remote", 3, "silent", 61, 5, "open"],
  ["Software Engineer", "Quarrystone", "blast permits for quarries", "backend", HYD, "onsite", 3, "silent", 58, 4, "open"],
  ["Full Stack Engineer", "Peacock Chair", "furniture by the month", "fullstack", BLR, "hybrid", 2, "silent", 55, 6, 28],
  ["Backend Engineer", "Halfmoon Dairy", "milk rounds for co-ops", "backend", BLR, "onsite", 3, "silent", 52, 3, 25],
  ["Senior Software Engineer", "Windrow", "wind reports for farms", "backend", REMOTE_IN, "remote", 7, "silent", 49, 5, "open"],
  ["Software Engineer", "Chalkboard", "timetables for tutors", "fullstack", null, null, 2, "silent", 46, 4, "unreadable"],
  ["Backend Engineer", "Banyan Desk", "help desks for banks", "backend", BLR, "hybrid", 3, "silent", 43, 7, 19],
  ["Software Engineer", "Saltpan", "tide alerts for fishers", "backend", REMOTE_IN, "remote", 2, "silent", 39, 5, "open"],
  ["Backend Engineer", "Juteworks", "bale tags for mills", "backend", BLR, "hybrid", 3, "silent", 35, 4, 13],
  ["Full Stack Engineer", "Firefly Street", "street light repairs", "fullstack", MUM, "hybrid", 2, "silent", 31, 6, "open"],
  ["Software Engineer", "Windowseat", "seat maps for buses", "fullstack", BLR, "hybrid", 2, "silent", 27, 3, 9],
  ["Backend Engineer", "Clay Oven", "supper clubs", "backend", BLR, "hybrid", 3, "silent", 22, 5, "open"],
  ["Software Engineer", "Rosewood Ledger", "books for temple trusts", "backend", BLR, "onsite", 2, "silent", 17, 4, 4],
];

export const seatRejections = (today: Day): Rejection[] => fromRows(ROWS, today);

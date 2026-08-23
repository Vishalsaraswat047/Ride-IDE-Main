/**
 * Local verified-institution database for the desktop app — mirrors the
 * backend's `institutions` table (apps/backend/src/student.ts seed).
 *
 * Same rule everywhere: only domains registered and validated here are
 * accepted — never an arbitrary ".edu-looking" address. Student status is
 * granted only after a one-time code issued to the institutional email
 * (locally shown when no mail service is attached), and expires after
 * 12 months (re-verification required).
 */

export interface Institution {
  id: string;
  name: string;
  country: string;
  domains: string[];
}

export const INSTITUTIONS: readonly Institution[] = [
  { id: "inst-galgotias", name: "Galgotias University", country: "IN", domains: ["galgotiasuniversity.edu.in", "galgotiasuniversity.ac.in"] },
  { id: "inst-iit-delhi", name: "IIT Delhi", country: "IN", domains: ["iitd.ac.in", "iitd.ernet.in"] },
  { id: "inst-iit-bombay", name: "IIT Bombay", country: "IN", domains: ["iitb.ac.in"] },
  { id: "inst-iit-madras", name: "IIT Madras", country: "IN", domains: ["iitm.ac.in", "smail.iitm.ac.in"] },
  { id: "inst-iit-kharagpur", name: "IIT Kharagpur", country: "IN", domains: ["iitkgp.ac.in", "iitkgp.ernet.in"] },
  { id: "inst-iit-kanpur", name: "IIT Kanpur", country: "IN", domains: ["iitk.ac.in"] },
  { id: "inst-nits", name: "NITs (National Institutes of Technology)", country: "IN", domains: ["nitc.ac.in", "nitk.ac.in", "nitw.ac.in", "nitrkl.ac.in", "nitj.ac.in", "mnit.ac.in", "nitdgp.ac.in", "nitp.ac.in"] },
  { id: "inst-iiit-hyd", name: "IIIT Hyderabad", country: "IN", domains: ["iiit.ac.in"] },
  { id: "inst-delhi-univ", name: "University of Delhi", country: "IN", domains: ["du.ac.in"] },
  { id: "inst-bits-pilani", name: "BITS Pilani", country: "IN", domains: ["pilani.bits-pilani.ac.in", "bits-pilani.ac.in"] },
  { id: "inst-vit", name: "VIT Vellore", country: "IN", domains: ["vit.ac.in", "vitstudent.ac.in"] },
  { id: "inst-srm", name: "SRM Institute of Science and Technology", country: "IN", domains: ["srmist.edu.in", "srmuniv.ac.in"] },
  { id: "inst-amity", name: "Amity University", country: "IN", domains: ["amity.edu"] },
  { id: "inst-lpu", name: "Lovely Professional University", country: "IN", domains: ["lpu.in", "lpu.co.in"] },
  { id: "inst-anna", name: "Anna University", country: "IN", domains: ["annauniv.edu", "auist.net"] },
  { id: "inst-jadavpur", name: "Jadavpur University", country: "IN", domains: ["jadavpuruniversity.in"] },
  { id: "inst-pune", name: "University of Pune (SPPU)", country: "IN", domains: ["unipune.ac.in"] },
  { id: "inst-mit", name: "MIT (Massachusetts Institute of Technology)", country: "US", domains: ["mit.edu"] },
  { id: "inst-stanford", name: "Stanford University", country: "US", domains: ["stanford.edu"] },
  { id: "inst-berkeley", name: "UC Berkeley", country: "US", domains: ["berkeley.edu"] },
  { id: "inst-oxford", name: "University of Oxford", country: "GB", domains: ["ox.ac.uk"] },
  { id: "inst-cambridge", name: "University of Cambridge", country: "GB", domains: ["cam.ac.uk"] },
  { id: "inst-toronto", name: "University of Toronto", country: "CA", domains: ["utoronto.ca"] },
  { id: "inst-ntu", name: "NTU Singapore", country: "SG", domains: ["ntu.edu.sg"] },
  { id: "inst-nus", name: "NUS Singapore", country: "SG", domains: ["nus.edu.sg"] },
  { id: "inst-tum", name: "TU Munich", country: "DE", domains: ["tum.de"] },
  { id: "inst-kth", name: "KTH Royal Institute of Technology", country: "SE", domains: ["kth.se"] },
  { id: "inst-tokyo", name: "University of Tokyo", country: "JP", domains: ["u-tokyo.ac.jp"] },
];

/** Exact or subdomain match against a verified institution domain. */
export function findInstitutionByEmail(email: string): Institution | null {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  if (!domain) return null;
  for (const inst of INSTITUTIONS) {
    for (const d of inst.domains) {
      const dLower = d.toLowerCase();
      if (domain === dLower || domain.endsWith(`.${dLower}`)) return inst;
    }
  }
  return null;
}
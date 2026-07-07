import { Link, Navigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import MapOpenLink from '../components/MapOpenLink'

const SOURCES = {
  dsa: {
    label: 'European Commission - Digital Services Act',
    href: 'https://digital-strategy.ec.europa.eu/en/policies/digital-services-act',
  },
  dsaRights: {
    label: 'User rights under the DSA',
    href: 'https://digital-strategy.ec.europa.eu/en/factpages/user-rights-under-digital-services-act',
  },
  transparency: {
    label: 'EDPB transparency guidelines',
    href: 'https://www.edpb.europa.eu/documents/guideline/article-29-working-party-guidelines-on-transparency-under-regulation-2016679_en',
  },
  cookies: {
    label: 'Your Europe - cookies and consent',
    href: 'https://europa.eu/youreurope/business/growing/digitalising/online-privacy/index_en.htm',
  },
  consent: {
    label: 'European Commission - valid consent',
    href: 'https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/legal-grounds-processing-data/grounds-processing/when-consent-valid_en',
  },
}

const outletLocations = [
  {
    name: 'Aura Desk Athens',
    area: 'Σύνταγμα',
    address: 'Μητροπόλεως 12, Αθήνα',
    hours: 'Δευ-Παρ 10:00-18:00',
    services: ['Έκδοση εισιτηρίων', 'Αλλαγές κράτησης', 'Υποστήριξη λογαριασμού'],
  },
  {
    name: 'Aura Desk Thessaloniki',
    area: 'Λαδάδικα',
    address: 'Κατούνη 6, Θεσσαλονίκη',
    hours: 'Τρι-Σαβ 11:00-19:00',
    services: ['Παραλαβή εισιτηρίων', 'Πληρωμή με κάρτα', 'Πληροφορίες χώρων'],
  },
  {
    name: 'Aura Pop-up Patra',
    area: 'Κέντρο',
    address: 'Ρήγα Φεραίου 88, Πάτρα',
    hours: 'Μόνο σε μεγάλες διοργανώσεις',
    services: ['Last-minute εισιτήρια', 'Έλεγχος διαθεσιμότητας'],
  },
]

const PAGES = {
  about: {
    section: 'Εταιρεία',
    title: 'Σχετικά με εμάς',
    intro: 'Το AuraBooking είναι ένας κατάλογος εκδηλώσεων και κρατήσεων φτιαγμένος για γρήγορη ανακάλυψη, καθαρές τιμές και λιγότερη τριβή μέχρι την είσοδο.',
    stats: [
      ['3', 'πόλεις εκκίνησης'],
      ['4', 'βασικές κατηγορίες'],
      ['24/7', 'ψηφιακή πρόσβαση'],
    ],
    sections: [
      {
        title: 'Τι λύνουμε',
        text: 'Οι χρήστες συχνά ψάχνουν σε πολλές πηγές για ημερομηνίες, τιμές, χώρους και διαθεσιμότητα. Το AuraBooking τα συγκεντρώνει σε μία ροή με φίλτρα και καθαρή παρουσίαση.',
        items: ['Ενιαία αναζήτηση ανά πόλη, κατηγορία και τιμή', 'Γρήγορη μετάβαση από κάρτα σε λεπτομέρειες', 'Τοπικές κρατήσεις και ιστορικό για τον χρήστη'],
      },
      {
        title: 'Πώς δουλεύουμε',
        text: 'Η εμπειρία χτίζεται γύρω από πραγματικές εργασίες: βρίσκω, συγκρίνω, κρατάω, επιστρέφω στην κράτησή μου.',
        items: ['Λιγότερα βήματα στο browsing', 'Πυκνή αλλά καθαρή πληροφορία', 'Σχεδιασμός που αντέχει συχνή χρήση'],
      },
    ],
    timeline: [
      ['Discover', 'Κατάλογος με φίλτρα και προτεινόμενες κατηγορίες.'],
      ['Book', 'Επιλογή εισιτηρίου και αποθήκευση κράτησης στον λογαριασμό.'],
      ['Attend', 'Πληροφορίες χώρου, χρόνου και εισόδου πριν την εκδήλωση.'],
    ],
    cta: ['Δες εκδηλώσεις', '/events'],
  },
  careers: {
    section: 'Εταιρεία',
    title: 'Καριέρα',
    intro: 'Η ομάδα χρειάζεται ανθρώπους που μπορούν να συνδυάσουν προϊόν, λειτουργίες εκδηλώσεων και αξιόπιστη τεχνολογία.',
    stats: [
      ['Hybrid', 'τρόπος συνεργασίας'],
      ['Athens', 'κύρια βάση'],
      ['Open', 'πρακτική άσκηση'],
    ],
    sections: [
      {
        title: 'Ρόλοι που μας ενδιαφέρουν',
        text: 'Δεν προβάλλουμε ψεύτικες ανοιχτές θέσεις. Αυτοί είναι οι ρόλοι που ταιριάζουν στο roadmap όταν ανοίξει πρόσληψη.',
        items: ['Frontend engineer για React εμπειρίες υψηλής χρήσης', 'Μηχανικός υποδομών για κρατήσεις και αποθέματα', 'Operations associate για χώρους, διοργανωτές και φυσικά σημεία'],
      },
      {
        title: 'Πώς αξιολογούμε',
        text: 'Μας ενδιαφέρει να βλέπουμε καθαρή σκέψη, συνεννόηση και δουλειά που μπορεί να συντηρηθεί.',
        items: ['Μικρή πρακτική άσκηση αντί για ατελείωτα interviews', 'Σαφής συζήτηση για scope και προσδοκίες', 'Feedback ακόμη και όταν δεν προχωρήσει η συνεργασία'],
      },
    ],
    roles: [
      ['Frontend Product Engineer', 'React, accessibility, responsive UI', 'Pipeline'],
      ['Platform Engineer', 'Ασφάλεια, κρατήσεις και κανόνες διαθεσιμότητας', 'Pipeline'],
      ['Event Operations Associate', 'Organizer onboarding, venue data, support playbooks', 'Internship'],
    ],
    cta: ['Επικοινωνία', '/info/contact'],
  },
  organizers: {
    section: 'Εταιρεία',
    title: 'Συνεργασία διοργανωτών',
    intro: 'Για διοργανωτές που θέλουν να δημοσιεύουν εκδηλώσεις με καθαρά δεδομένα, ελεγχόμενη διαθεσιμότητα και απλή εμπειρία κράτησης.',
    stats: [
      ['5 βήματα', 'onboarding'],
      ['Real-time', 'διαθεσιμότητα'],
      ['Multi-ticket', 'τύποι εισιτηρίων'],
    ],
    sections: [
      {
        title: 'Τι παίρνει ο διοργανωτής',
        text: 'Η πλατφόρμα οργανώνει τα βασικά αντικείμενα μιας εκδήλωσης χωρίς να αναγκάζει τον διοργανωτή να στήσει δικό του checkout.',
        items: ['Σελίδα εκδήλωσης με χώρο, ώρα, περιγραφή και media', 'Τύποι εισιτηρίων με τιμή, ποσότητα και διαθέσιμα', 'Κατηγορίες για καλύτερη ανακάλυψη στον κατάλογο'],
      },
      {
        title: 'Ροή συνεργασίας',
        text: 'Η συνεργασία ξεκινά με έλεγχο στοιχείων και τελειώνει με δημοσιευμένη εκδήλωση στον κατάλογο.',
        items: ['Έλεγχος διοργανωτή', 'Καταχώρηση εκδήλωσης', 'Έλεγχος περιεχομένου', 'Δημοσίευση', 'Παρακολούθηση κρατήσεων'],
      },
    ],
    checklist: ['Νόμιμη επωνυμία ή στοιχεία ομάδας', 'Στοιχεία χώρου και ημερομηνίας', 'Πολιτική ακύρωσης', 'Τελικές τιμές εισιτηρίων', 'Υλικό προβολής'],
    cta: ['Δημιουργία λογαριασμού', '/login'],
  },
  outlets: {
    section: 'Εταιρεία',
    title: 'Φυσικά σημεία πώλησης',
    intro: 'Τα φυσικά σημεία βοηθούν χρήστες που θέλουν υποστήριξη από κοντά, παραλαβή εισιτηρίων ή πληρωμή εκτός online ροής.',
    stats: [
      ['3', 'πιλοτικά σημεία'],
      ['2', 'μόνιμα desks'],
      ['1', 'pop-up μοντέλο'],
    ],
    map: {
      title: 'Κέντρο Αθήνας',
      src: 'https://www.openstreetmap.org/export/embed.html?bbox=23.726%2C37.973%2C23.741%2C37.985&layer=mapnik&marker=37.9795%2C23.7348',
      openUrl: 'https://www.openstreetmap.org/?mlat=37.9795&mlon=23.7348#map=16/37.9795/23.7348',
    },
    outlets: outletLocations,
    sections: [
      {
        title: 'Πριν πας',
        text: 'Τα σημεία δεν αντικαθιστούν την online κράτηση. Λειτουργούν ως υποστήριξη για συγκεκριμένες εργασίες.',
        items: ['Έχε μαζί σου αριθμό κράτησης ή email λογαριασμού', 'Έλεγξε αν η εκδήλωση υποστηρίζει φυσική παραλαβή', 'Για sold-out εκδηλώσεις δεν κρατάμε ξεχωριστό απόθεμα στα desks'],
      },
    ],
    cta: ['Δες εκδηλώσεις', '/events'],
  },
  contact: {
    section: 'Υποστήριξη',
    title: 'Επικοινωνία',
    intro: 'Η υποστήριξη χωρίζεται ανά θέμα ώστε να ξέρεις πού να πας και τι πληροφορίες χρειάζεται να έχεις έτοιμες.',
    stats: [
      ['24 ώρες', 'τυπική απάντηση'],
      ['3 κανάλια', 'υποστήριξης'],
      ['GR/EN', 'γλώσσες'],
    ],
    sections: [
      {
        title: 'Κρατήσεις',
        text: 'Για αλλαγές, ακυρώσεις ή έλεγχο εισιτηρίου, ξεκίνα από τη σελίδα κρατήσεων.',
        items: ['Αριθμός κράτησης', 'Email λογαριασμού', 'Τίτλος εκδήλωσης'],
      },
      {
        title: 'Διοργανωτές',
        text: 'Για δημοσίευση, αλλαγές event data ή συνεργασία, στείλε πλήρη στοιχεία διοργανωτή.',
        items: ['Επωνυμία ή ομάδα', 'Πόλη και χώρος', 'Εκτιμώμενη χωρητικότητα'],
      },
    ],
    contactCards: [
      ['support@aurabooking.local', 'Κρατήσεις και λογαριασμοί'],
      ['organizers@aurabooking.local', 'Συνεργασίες διοργανωτών'],
      ['legal@aurabooking.local', 'Νομικά και αιτήματα δεδομένων'],
    ],
    map: {
      title: 'Σημείο υποστήριξης Αθήνας',
      src: 'https://www.openstreetmap.org/export/embed.html?bbox=23.726%2C37.973%2C23.741%2C37.985&layer=mapnik&marker=37.9795%2C23.7348',
      openUrl: 'https://www.openstreetmap.org/?mlat=37.9795&mlon=23.7348#map=16/37.9795/23.7348',
    },
    cta: ['Συχνές ερωτήσεις', '/faq'],
  },
  terms: {
    section: 'Νομικά',
    title: 'Όροι χρήσης',
    intro: 'Οι όροι περιγράφουν τη σχέση χρήστη, διοργανωτή και πλατφόρμας για αναζήτηση εκδηλώσεων και κρατήσεις.',
    updated: 'Τελευταία ενημέρωση: 9 Αυγούστου 2026',
    sections: [
      {
        title: 'Χρήση υπηρεσίας',
        text: 'Η υπηρεσία προβάλλει εκδηλώσεις, διαθεσιμότητα και τιμές που μπορεί να αλλάζουν από τον διοργανωτή ή το απόθεμα.',
        items: ['Ο χρήστης οφείλει να παρέχει αληθή στοιχεία', 'Η κράτηση ολοκληρώνεται μόνο όταν επιβεβαιωθεί', 'Οι κανόνες εισόδου μπορεί να διαφέρουν ανά χώρο'],
      },
      {
        title: 'Διοργανωτές και περιεχόμενο',
        text: 'Οι διοργανωτές είναι υπεύθυνοι για την ακρίβεια τίτλων, περιγραφών, ωρών, χώρων και πολιτικών ακύρωσης.',
        items: ['Δεν επιτρέπεται παραπλανητική περιγραφή', 'Οι τελικές τιμές πρέπει να είναι εμφανείς', 'Το περιεχόμενο μπορεί να αποσυρθεί αν παραβιάζει κανόνες'],
      },
    ],
    sources: [SOURCES.dsa],
    cta: ['Επικοινωνία', '/info/contact'],
  },
  privacy: {
    section: 'Νομικά',
    title: 'Πολιτική ιδιωτικότητας',
    intro: 'Η πολιτική εξηγεί ποια δεδομένα χρησιμοποιούνται για λογαριασμό, κράτηση, ασφάλεια και βελτίωση της εμπειρίας.',
    updated: 'Τελευταία ενημέρωση: 9 Αυγούστου 2026',
    sections: [
      {
        title: 'Δεδομένα που χρειάζονται',
        text: 'Η εφαρμογή χρησιμοποιεί δεδομένα που σχετίζονται με σύνδεση, ρόλο χρήστη, κρατήσεις και προτιμήσεις περιήγησης.',
        items: ['Στοιχεία λογαριασμού και authentication token', 'Ιστορικό τοπικών κρατήσεων', 'Προτιμήσεις εμφάνισης όπως θέμα και accent'],
      },
      {
        title: 'Δικαιώματα χρήστη',
        text: 'Σύμφωνα με τις αρχές διαφάνειας του GDPR, οι πληροφορίες πρέπει να είναι εύκολα προσβάσιμες, σαφείς και κατανοητές.',
        items: ['Πρόσβαση στα δεδομένα', 'Διόρθωση ανακριβών στοιχείων', 'Αίτημα διαγραφής όπου επιτρέπεται'],
      },
    ],
    dataTable: [
      ['Λογαριασμός', 'Σύνδεση και ρόλοι', 'Όσο ο λογαριασμός είναι ενεργός'],
      ['Κρατήσεις', 'Προβολή ιστορικού', 'Όσο χρειάζεται για υποστήριξη'],
      ['Προτιμήσεις', 'Εμφάνιση εφαρμογής', 'Μέχρι διαγραφή από χρήστη/browser'],
    ],
    sources: [SOURCES.transparency],
    cta: ['Ρυθμίσεις', '/settings'],
  },
  cookies: {
    section: 'Νομικά',
    title: 'Πολιτική cookies',
    intro: 'Η εφαρμογή χρησιμοποιεί κυρίως τοπική αποθήκευση για λειτουργικές προτιμήσεις. Cookies ή παρόμοιες τεχνολογίες που δεν είναι απαραίτητες χρειάζονται καθαρή ενημέρωση και, όπου απαιτείται, συγκατάθεση.',
    updated: 'Τελευταία ενημέρωση: 9 Αυγούστου 2026',
    sections: [
      {
        title: 'Τι αποθηκεύεται τοπικά',
        text: 'Στην τρέχουσα frontend εμπειρία αποθηκεύονται ρυθμίσεις όπως theme, accent, token και τοπικές κρατήσεις.',
        items: ['aura_theme για εμφάνιση', 'aura_accent για χρωματική προτίμηση', 'aura_token για σύνδεση', 'aura_bookings για τοπικές κρατήσεις'],
      },
      {
        title: 'Συγκατάθεση',
        text: 'Για cookies που απαιτούν συγκατάθεση, η ενημέρωση πρέπει να είναι σαφής και η ανάκληση τόσο εύκολη όσο η αποδοχή.',
        items: ['Ξεχωριστή επιλογή ανά σκοπό όταν χρειάζεται', 'Καμία προεπιλεγμένη αποδοχή μη απαραίτητων cookies', 'Δυνατότητα ανάκλησης χωρίς μειονέκτημα'],
      },
    ],
    dataTable: [
      ['Λειτουργικά', 'Θέμα, χρώμα, σύνδεση', 'Απαραίτητη λειτουργία'],
      ['Analytics', 'Δεν είναι ενεργό', 'Θα ζητείται συγκατάθεση αν προστεθεί'],
      ['Marketing', 'Δεν είναι ενεργό', 'Opt-in μόνο αν προστεθεί'],
    ],
    sources: [SOURCES.cookies, SOURCES.consent],
    cta: ['Ρυθμίσεις', '/settings'],
  },
  dsa: {
    section: 'Νομικά',
    title: 'DSA compliance',
    intro: 'Η σελίδα περιγράφει πώς το AuraBooking αντιμετωπίζει αναφορές περιεχομένου, διοργανωτές και διαφάνεια αποφάσεων με βάση τις αρχές του Digital Services Act.',
    updated: 'Τελευταία ενημέρωση: 9 Αυγούστου 2026',
    sections: [
      {
        title: 'Σημεία επαφής και αναφορές',
        text: 'Οι πλατφόρμες πρέπει να προσφέρουν προσβάσιμο τρόπο επικοινωνίας και μηχανισμό αναφοράς παράνομου ή προβληματικού περιεχομένου.',
        items: ['Αναφορά εκδήλωσης με ID και λόγο', 'Απάντηση με κατάσταση εξέτασης', 'Καταγραφή απόφασης και αιτιολογίας'],
      },
      {
        title: 'Διαφάνεια αποφάσεων',
        text: 'Όταν περιεχόμενο περιορίζεται ή αφαιρείται, ο επηρεαζόμενος χρήστης ή διοργανωτής πρέπει να λαμβάνει κατανοητή εξήγηση.',
        items: ['Ποιος κανόνας εφαρμόστηκε', 'Ποια ενέργεια έγινε', 'Πώς μπορεί να ζητηθεί επανεξέταση'],
      },
    ],
    timeline: [
      ['Notice', 'Ο χρήστης ή αρχή στέλνει αναφορά.'],
      ['Review', 'Η ομάδα ελέγχει την εκδήλωση και τα αποδεικτικά στοιχεία.'],
      ['Decision', 'Γίνεται διατήρηση, διόρθωση, περιορισμός ή αφαίρεση.'],
      ['Appeal', 'Ο διοργανωτής μπορεί να ζητήσει επανεξέταση.'],
    ],
    sources: [SOURCES.dsa, SOURCES.dsaRights],
    cta: ['Αναφορά μέσω επικοινωνίας', '/info/contact'],
  },
}

function StatStrip({stats}) {
  if (!stats?.length) return null
  return (
    <div className="info-stats">
      {stats.map(([value, label]) => (
        <div className="info-stat" key={`${value}-${label}`}>
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

function SectionBlock({section, index}) {
  return (
    <Reveal className="info-panel" delay={Math.min(index * 60, 180)}>
      <h2>{section.title}</h2>
      <p>{section.text}</p>
      <ul>
        {section.items.map(item => <li key={item}>{item}</li>)}
      </ul>
    </Reveal>
  )
}

function Timeline({items}) {
  if (!items?.length) return null
  return (
    <section className="section info-section">
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Ροή</p>
          <h2 className="section-title">Πώς προχωρά</h2>
        </div>
      </Reveal>
      <div className="info-timeline">
        {items.map(([title, text], index) => (
          <Reveal className="info-step" key={title} delay={Math.min(index * 55, 220)}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function DataTable({rows}) {
  if (!rows?.length) return null
  return (
    <Reveal className="info-table-wrap">
      <table className="info-table">
        <thead>
          <tr>
            <th>Κατηγορία</th>
            <th>Σκοπός</th>
            <th>Χειρισμός</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.join('-')}>
              {row.map(cell => <td key={cell}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Reveal>
  )
}

function MapPanel({map}) {
  if (!map) return null
  return (
    <Reveal className="info-map">
      <div>
        <p className="eyebrow">Χάρτης</p>
        <h2>{map.title}</h2>
      </div>
      <div className="info-map-frame">
        <iframe title={map.title} src={map.src} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        <MapOpenLink href={map.openUrl} />
      </div>
    </Reveal>
  )
}

function OutletCards({items}) {
  if (!items?.length) return null
  return (
    <section className="section info-section">
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Σημεία</p>
          <h2 className="section-title">Πού εξυπηρετούμε</h2>
        </div>
      </Reveal>
      <div className="info-card-grid">
        {items.map((outlet, index) => (
          <Reveal className="info-card" key={outlet.name} delay={Math.min(index * 60, 180)}>
            <span className="info-card-kicker">{outlet.area}</span>
            <h3>{outlet.name}</h3>
            <p>{outlet.address}</p>
            <strong>{outlet.hours}</strong>
            <div className="tag-row">
              {outlet.services.map(service => <span className="tag" key={service}>{service}</span>)}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function RoleCards({roles}) {
  if (!roles?.length) return null
  return (
    <section className="section info-section">
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Ρόλοι</p>
          <h2 className="section-title">Πεδία συνεργασίας</h2>
        </div>
      </Reveal>
      <div className="info-card-grid">
        {roles.map(([role, focus, status], index) => (
          <Reveal className="info-card" key={role} delay={Math.min(index * 60, 180)}>
            <span className="info-card-kicker">{status}</span>
            <h3>{role}</h3>
            <p>{focus}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function ContactCards({cards}) {
  if (!cards?.length) return null
  return (
    <section className="section info-section">
      <div className="info-card-grid">
        {cards.map(([email, text], index) => (
          <Reveal className="info-card" key={email} delay={Math.min(index * 60, 180)}>
            <span className="info-card-kicker">Email</span>
            <h3>{email}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Checklist({items}) {
  if (!items?.length) return null
  return (
    <Reveal className="info-panel info-checklist">
      <h2>Checklist</h2>
      <ul>
        {items.map(item => <li key={item}>{item}</li>)}
      </ul>
    </Reveal>
  )
}

function Sources({items}) {
  if (!items?.length) return null
  return (
    <Reveal className="info-sources">
      <p className="eyebrow">Πηγές</p>
      <div>
        {items.map(source => (
          <a href={source.href} key={source.href} target="_blank" rel="noreferrer">{source.label}</a>
        ))}
      </div>
    </Reveal>
  )
}

export default function InfoPage() {
  const {slug} = useParams()
  const page = PAGES[slug]

  if (!page) return <Navigate to="/" replace />

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: page.title}]} />
      <PageBackLink to="/">Πίσω στην αρχική</PageBackLink>

      <Reveal className="info-hero">
        <div>
          <p className="eyebrow">{page.section}</p>
          <h1 className="section-title">{page.title}</h1>
          <p className="section-note">{page.intro}</p>
          {page.updated && <span className="info-updated">{page.updated}</span>}
        </div>
        <StatStrip stats={page.stats} />
      </Reveal>

      <section className="section info-section">
        <div className="info-grid">
          {page.sections?.map((section, index) => <SectionBlock section={section} index={index} key={section.title} />)}
          <Checklist items={page.checklist} />
        </div>
      </section>

      <RoleCards roles={page.roles} />
      <OutletCards items={page.outlets} />
      <ContactCards cards={page.contactCards} />
      <Timeline items={page.timeline} />
      <DataTable rows={page.dataTable} />
      <MapPanel map={page.map} />
      <Sources items={page.sources} />

      <section className="section">
        <Reveal className="info-cta">
          <div>
            <p className="eyebrow">Επόμενο βήμα</p>
            <h2>{page.cta?.[0] || 'Συνέχεια'}</h2>
          </div>
          <Link className="btn primary" to={page.cta?.[1] || '/events'}>{page.cta?.[0] || 'Δες εκδηλώσεις'}</Link>
        </Reveal>
      </section>
    </div>
  )
}

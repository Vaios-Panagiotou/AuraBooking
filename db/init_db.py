import sys
import shutil
from pathlib import Path
from datetime import datetime

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.append(str(BACKEND_DIR))

DB_DIR = Path(__file__).resolve().parent
FILE_PATH = DB_DIR / ".sens_data.txt"
UPLOADS_DIR = BACKEND_DIR / "uploads"
SEED_MEDIA_DIR = UPLOADS_DIR / "event-media"


from sqlalchemy import text
from faker import Faker
from sqlalchemy.orm import Session
from app.database import engine, SessionLocal
from unidecode import unidecode
from app.models import *
from app.security import security
from app.database import DATABASE_NAME

Faker.seed(1)
fake = Faker("el_GR")

# Destroy old DB and make a new one
def destroy_and_init_db():
    print("Delete DataBase (drop all tables)...")
    with engine.connect() as connection:
        connection.execute(text(f"DROP DATABASE IF EXISTS `{DATABASE_NAME}`;"))
        connection.execute(text(f"CREATE DATABASE `{DATABASE_NAME}`;"))
        connection.execute(text(f"USE `{DATABASE_NAME}`;"))

    print("Create DataBase (create all tables)...")
    Base.metadata.create_all(engine)

# Create Categories (Chat)
def create_categories(db: Session):

    categories = [
        Category(name="Music & Concerts", description="Live music events, festivals and concerts"),
        Category(name="Technology & IT"),
        Category(name="Sports & Fitness", description="Outdoor sports, marathons and yoga sessions"),
        Category(name="Arts & Culture"),
        Category(name="Food & Drink", description="Wine tasting, street food and cooking classes"),
        Category(name="DnD", description="Dungeon and Dragons"),
        Category(name="Riot", description="Riot theme event"),
        Category(name="Hayate")
    ]

    db.add_all(categories)
    db.flush()
    print("Categories Created.")

# Create Users (Hybrid Chat-Faker). Must save Sensitive data to a File for US
def create_users(db: Session, count: int = 40):

    # Create random Phones with specific Format
    phones = set()
    while len(phones) != count:
        phone = fake.numerify("+69-###-###-##")
        if phone not in phones:
            phones.add(phone)
    phones = list(phones)

    # Create random AFMes with specific Format
    afmes = set()
    while len(afmes) != count:
        afm = fake.numerify("##########")
        if afm not in afmes:
            afmes.add(afm)
    afmes = list(afmes)

    # Create random Postal Codes with specifi Format
    postal_codes = set()
    while len(postal_codes) != count:
        postal_code = fake.numerify("### ##")
        if postal_code not in postal_codes:
            postal_codes.add(postal_code)
    postal_codes = list(postal_codes)

    # Data to store in FILE a plaintext
    # Afmes, Postal Codes, Passwords, Addresses
    passwords = [fake.password(length=15) for _ in range(count)]
    if count > 40:
        raise ValueError("The seed contains locations for at most 40 users.")

    # Keep the seeded locations real so profile and event maps point to useful places.
    locations = [
        ("Athens", "Ermou 1", 23.72750, 37.98380),
        ("Athens", "Panepistimiou 30", 23.73380, 37.98080),
        ("Athens", "Kifisias 37", 23.78712, 38.03541),
        ("Piraeus", "Akti Miaouli 10", 23.64350, 37.94200),
        ("Thessaloniki", "Tsimiski 1", 22.94440, 40.63230),
        ("Thessaloniki", "Megatou Alexandrou 2", 22.94770, 40.62500),
        ("Patra", "Agiou Nikolaou 1", 21.73460, 38.24660),
        ("Patra", "Akti Dymaion 10", 21.73121, 38.24111),
        ("Heraklion", "25 Avgoustou 1", 25.13470, 35.34000),
        ("Heraklion", "Sofokli Venizelou 1", 25.13688, 35.34412),
        ("Larissa", "Kouma 22", 22.41723, 39.63781),
        ("Volos", "Argonafton 40", 22.94781, 39.36012),
        ("Chania", "Halidon 1", 24.01800, 35.51620),
        ("Rethymno", "Arkadiou 100", 24.47190, 35.36570),
        ("Rhodes", "Ippokratous Square 1", 28.22680, 36.44420),
        ("Corfu", "Nikiforou Theotoki 1", 19.92170, 39.62430),
        ("Kalamata", "Aristomenous 1", 22.11470, 37.03740),
        ("Ioannina", "Averof 1", 20.85200, 39.66500),
        ("Kavala", "Kountouriotou 1", 24.41130, 40.93960),
        ("Alexandroupoli", "Leoforos Dimokratias 1", 25.87600, 40.84720),
        ("Lamia", "Karaiskaki 1", 22.43330, 38.89950),
        ("Nafplio", "Syntagma Square 1", 22.79260, 37.56730),
        ("Kos", "Akti Kountouriotou 1", 27.28770, 36.89370),
        ("Mykonos", "Matogianni 1", 25.32890, 37.44670),
        ("Santorini", "Fira 1", 25.43170, 36.41610),
        ("Zakynthos", "Solomos Square 1", 20.89540, 37.78700),
        ("Skiathos", "Papadiamanti 1", 23.48660, 39.16200),
        ("Skopelos", "Skopelos Port 1", 23.72970, 39.12460),
        ("Kalambaka", "Trikalon 1", 21.62820, 39.70470),
        ("Trikala", "Asklipiou 1", 21.76890, 39.55530),
        ("Serres", "Merarchias 1", 23.54750, 41.08560),
        ("Kozani", "Nikis 1", 21.78890, 40.30070),
        ("Agrinio", "Papastratou 1", 21.40770, 38.62140),
        ("Pyrgos", "28is Oktovriou 1", 21.44100, 37.67170),
        ("Chalkida", "Kotsou 1", 23.59940, 38.46350),
        ("Orestiada", "Vasileos Konstantinou 1", 26.52900, 41.50300),
        ("Agios Dimitrios", "Eleftheriou Venizelou 1", 23.73500, 37.93500),
        ("Glyfada", "Andrea Metaxa 1", 23.75150, 37.86200),
        ("Marousi", "Kifisias 1", 23.80500, 38.05600),
        ("Jerusalem", "Jaffa Road 97", 35.21370, 31.78360),
    ]
    cities, addresses, cord_longitudes, cord_latitudes = zip(*locations)

    # Create User with MR FAKER (T1). GREEK data with ENGLISH letters
    users = []
    for i in range(count):

        # Default
        role: str = User_role.PARTICIPANT
        state: str = User_state.ACCEPTED

        # More options base on (i)
        if i in [0,1]:
            role = User_role.SUPERUSER
        elif i in [2,3,4,5,6,7,8,9,10]:
            role = User_role.ORGANIZER

        if i in [37,38]:
            state = User_state.REJECTED
        elif (i >= 30 and i < 37) or i == 10:
            state = User_state.PENDING

        # Special User (A very rich one)
        if i == count-1:
            user = User(
                first_name="Demo",
                last_name="Participant",
                nick_name="demo_participant",
                password=security.hashed_pasword(passwords[i]),
                email="demo.participant@example.com",
                phone="+30-690-000-0040",
                hashed_afm=security.hashed_value(afmes[i]),
                afm=security.encryption(afmes[i]),
                role=User_role.PARTICIPANT.value,
                city=cities[i],
                country="Israel" if cities[i] == "Jerusalem" else "Greece",
                postal_code=security.encryption(postal_codes[i]),
                address=security.encryption(addresses[i]),
                cord_longitude=cord_longitudes[i],
                cord_latitude=cord_latitudes[i],
                state=User_state.ACCEPTED,
            )

        else:
            user = User(
                first_name=unidecode(fake.first_name()),
                last_name=unidecode(fake.last_name()),
                nick_name=unidecode(fake.user_name()),
                password=security.hashed_pasword(passwords[i]),
                email=unidecode(fake.email()),
                phone=phones[i],
                hashed_afm=security.hashed_value(afmes[i]),
                afm=security.encryption(afmes[i]),
                role=role,
                city=cities[i],
                country="Greece",
                postal_code=security.encryption(postal_codes[i]),
                address=security.encryption(addresses[i]),
                cord_longitude=cord_longitudes[i],
                cord_latitude=cord_latitudes[i],
                state=state,
            )

        users.append(user)

    # Save Sensitive Data if FILE as it is
    with open(FILE_PATH, "w") as file:
        file.write(f"{"ID":<3} {"NICKNAME":<30} {"PASSWORD":<25} {"ROLE":<13} {"STATE":<13} {"AFM":<12} {"POSTAL_CODE":<20} {"ADDRESS"}\n")
        file.write(150 * "-" + "\n")

        for i in range(count):
            file.write(f"{i+1:<3} {users[i].nick_name:<30} {passwords[i]:<25} {users[i].role:<13} {users[i].state:<13} {afmes[i]:<12} {postal_codes[i]:<20} {addresses[i]}\n")

    db.add_all(users)
    db.flush()
    print("Users Created.")

# Create Events
def create_events(db: Session):

    events = [
        Event(user_id=3, title="Rock Wave Summer Fest",type="Festival",venue="OAKA Stadium",address="Kifisias 37",city="Athens",country="Greece",cord_longitude=23.78712,cord_latitude=38.03541,start_time="2025-08-15 18:00:00",end_time="2025-08-15 23:59:00",capacity=5000,state=Event_state.PUBLISHED,description="The biggest rock event of the summer with international bands."),
        Event(user_id=4, title="AI & Tech Summit 2026",type="Conference",venue="Macedonia Palace Conference Hall",address="Megatou Alexandrou 2",city="Thessaloniki",country="Greece",cord_longitude=22.95311,cord_latitude=40.61902,start_time="2026-09-10 09:00:00",end_time="2026-09-11 17:00:00",capacity=300,state=Event_state.PUBLISHED),
        Event(user_id=3, title="Patras City Marathon",type="Sports",venue="Patras Port Square",address="Akti Dymeon 10",city="Patra",country="Greece",cord_longitude=21.73121,cord_latitude=38.24111,start_time="2026-10-04 08:00:00",end_time="2026-10-04 14:00:00",capacity=1000,state=Event_state.PUBLISHED,description="Annual city marathon open for amateur and professional runners."),
        Event(user_id=4, title="Aegean Wine Tasting Night",type="Gastronomy",venue="Heraklion Venetian Harbor",address="Sofokli Venizelou 1",city="Heraklion",country="Greece",cord_longitude=25.13688,cord_latitude=35.34412,start_time="2026-08-20 20:00:00",end_time="2026-08-20 23:30:00",capacity=150,state=Event_state.PUBLISHED,),
        Event(user_id=5, title="Modern Art & Sculpture Expo",type="Exhibition",venue="Larissa Cultural Center",address="Kouma 22",city="Larissa",country="Greece",cord_longitude=22.41723,cord_latitude=39.63781,start_time="2026-11-01 10:00:00",end_time="2026-11-10 21:00:00",capacity=1000,state=Event_state.PUBLISHED,description="Exhibition featuring contemporary Greek artists and sculptors."),
        Event(user_id=6, title="Indie Music Night",type="Concert",venue="Volos Lab Bar",address="Argonafton 40",city="Volos",country="Greece",cord_longitude=22.94781,cord_latitude=39.36012,start_time="2025-08-28 21:30:00",end_time="2025-08-29 02:00:00",capacity=100,state=Event_state.DRAFT),
        Event(user_id=7, title="Skopelos Food Fight",type="Concert",venue="Skopelos Port",address="Skopelos Port 1",city="Skopelos",country="Greece",cord_longitude=23.72970,cord_latitude=39.12460,start_time="2025-08-22 21:30:00",end_time="2025-08-25 02:00:00",capacity=1000,state=Event_state.COMPLETED),
        Event(user_id=8, title="Event with no Bookings",type="Event",venue="Stavros Niarchos Park",address="Leof. Andrea Siggrou 364",city="Kallithea",country="Greece",cord_longitude=23.58060,cord_latitude=37.94200,start_time="2025-08-22 21:30:00",end_time="2025-08-25 02:00:00",capacity=340,state=Event_state.DRAFT),
        Event(user_id=9, title="Event that is Canceled",type="Event",venue="Zappeion Hall",address="Vasilissis Olgas 1",city="Athens",country="Greece",cord_longitude=23.73540,cord_latitude=37.96960,start_time="2025-08-22 21:30:00",end_time="2025-08-25 02:00:00",capacity=340,state=Event_state.CANCELLED)
    ]

    db.add_all(events)
    db.flush()

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    for upload_path in UPLOADS_DIR.iterdir():
        if upload_path.name == SEED_MEDIA_DIR.name and upload_path.is_dir():
            continue
        if upload_path.is_dir():
            shutil.rmtree(upload_path)
        else:
            upload_path.unlink()

    for event in events:
        (UPLOADS_DIR / f"event-{event.id}").mkdir(parents=True, exist_ok=True)

    print("Events Created.")

# Create Events - Category
def create_events_categories(db: Session):

    events_categories = [
        Event_Category(event_id=1, category_id=1),
        Event_Category(event_id=1, category_id=2),
        Event_Category(event_id=2, category_id=2),
        Event_Category(event_id=3, category_id=3),
        Event_Category(event_id=4, category_id=5),
        Event_Category(event_id=5, category_id=4),
        Event_Category(event_id=6, category_id=1),
        Event_Category(event_id=7, category_id=5)
    ]

    db.add_all(events_categories)
    db.flush()
    print("Events has Categories.")

# Create Media
def create_media(db: Session):

    medias = [
        Media(event_id=1, type=Media_type.JPG, is_teaser=True, name="Rock Wave main", url="/uploads/event-1/event-01.jpg"),
        Media(event_id=1, type=Media_type.JPG, is_teaser=False, name="Rock Wave crowd", url="/uploads/event-1/event-02.jpg"),
        Media(event_id=1, type=Media_type.JPG, is_teaser=False, name="Rock Wave stage", url="/uploads/event-1/event-03.jpg"),
        Media(event_id=2, type=Media_type.JPG, is_teaser=True, name="Summit auditorium", url="/uploads/event-2/event-04.jpg"),
        Media(event_id=2, type=Media_type.JPG, is_teaser=False, name="Summit speakers", url="/uploads/event-2/event-05.jpg"),
        Media(event_id=3, type=Media_type.JPG, is_teaser=True, name="Marathon route", url="/uploads/event-3/event-06.jpg"),
        Media(event_id=3, type=Media_type.JPG, is_teaser=False, name="Marathon runners", url="/uploads/event-3/event-07.jpg"),
        Media(event_id=4, type=Media_type.JPG, is_teaser=True, name="Wine tasting", url="/uploads/event-4/event-08.jpg"),
        Media(event_id=4, type=Media_type.JPG, is_teaser=False, name="Wine table", url="/uploads/event-4/event-09.jpg"),
        Media(event_id=5, type=Media_type.JPG, is_teaser=True, name="Sculpture gallery", url="/uploads/event-5/event-10.jpg"),
        Media(event_id=5, type=Media_type.JPG, is_teaser=False, name="Exhibition hall", url="/uploads/event-5/event-11.jpg"),
        Media(event_id=5, type=Media_type.JPG, is_teaser=False, name="Art detail", url="/uploads/event-5/event-20.jpg"),
        Media(event_id=6, type=Media_type.JPG, is_teaser=True, name="Indie night", url="/uploads/event-6/event-12.jpg"),
        Media(event_id=6, type=Media_type.JPG, is_teaser=False, name="Indie audience", url="/uploads/event-6/event-13.jpg"),
        Media(event_id=7, type=Media_type.JPG, is_teaser=True, name="Skopelos food", url="/uploads/event-7/event-14.jpg"),
        Media(event_id=7, type=Media_type.JPG, is_teaser=False, name="Island festival", url="/uploads/event-7/event-15.jpg"),
        Media(event_id=8, type=Media_type.JPG, is_teaser=True, name="Event venue", url="/uploads/event-8/event-16.jpg"),
        Media(event_id=8, type=Media_type.JPG, is_teaser=False, name="Event audience", url="/uploads/event-8/event-17.jpg"),
        Media(event_id=9, type=Media_type.JPG, is_teaser=True, name="Cancelled event", url="/uploads/event-9/event-18.jpg"),
        Media(event_id=9, type=Media_type.JPG, is_teaser=False, name="Venue detail", url="/uploads/event-9/event-19.jpg")
    ]

    for media in medias:
        filename = Path(media.url).name
        source_path = SEED_MEDIA_DIR / filename
        destination_path = UPLOADS_DIR / f"event-{media.event_id}" / filename
        if not source_path.is_file():
            raise FileNotFoundError(f"Seed media file does not exist: {source_path}")
        shutil.copy2(source_path, destination_path)

    db.add_all(medias)
    db.flush()
    print("Media Created. Events has Media.")

# Create Ticket Types
def create_ticket_types(db: Session):

    ticket_types = [
        Ticket_Type(event_id=1,name="General Admission",price=45.00,quantity=4000,available=3980,description="Standard standing entry ticket"),
        Ticket_Type(event_id=1,name="VIP Arena",price=120.00,quantity=1000,available=990),
        Ticket_Type(event_id=2,name="Regular Pass",price=150.00,quantity=250,available=240,description="Full access to all 2 days tech talks"),
        Ticket_Type(event_id=2,name="Student Pass",price=50.00,quantity=50, available=45),
        Ticket_Type(event_id=3,name="Runner Registration",price=20.00,quantity=1000,available=970,description="Marathon kit + official T-shirt"),
        Ticket_Type(event_id=4,name="Full Experience",price=35.00,quantity=150,available=135,description="Tasting pass for 8 different wines + platter"),
        Ticket_Type(event_id=5,name="Expo Entry",price=12.50,quantity=1000,available=1000,description="Day pass for exhibition access"),
        Ticket_Type(event_id=6,name="Expo Entry",price=10.00,quantity=200,available=200,description="Day pass for exhibition access"),
        Ticket_Type(event_id=7,name="Expo Entry",price=10.00,quantity=200,available=200,description="Day pass for exhibition access"),
        Ticket_Type(event_id=8,name="Test 1",price=10.00,quantity=13,available=13)
    ]

    db.add_all(ticket_types)
    db.flush()
    print("Ticket Types Created. Events has Tickets")

# Create Bookings
def create_bookings(db: Session):

    bookings = [
        Booking(user_id=12,ticket_type_id=1,count=2,total_cost=90.00,state=Booking_state.CONFIRMED.value,created_time=datetime(2026, 8, 24, 10, 15)),
        Booking(user_id=12,ticket_type_id=2,count=1,total_cost=120.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 25, 12, 30)),
        Booking(user_id=12,ticket_type_id=3,count=1,total_cost=150.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 13, 9, 0)),
        Booking(user_id=13,ticket_type_id=1,count=4,total_cost=180.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 26, 14, 45)),
        Booking(user_id=13,ticket_type_id=5,count=2,total_cost=40.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 14, 10, 30)),
        Booking(user_id=14,ticket_type_id=6,count=2,total_cost=70.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 15, 11, 45)),
        Booking(user_id=15,ticket_type_id=1,count=1,total_cost=45.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 27, 16, 0)),
        Booking(user_id=16,ticket_type_id=5,count=1,total_cost=20.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 16, 13, 0)),
        Booking(user_id=17,ticket_type_id=3,count=2,total_cost=300.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 17, 14, 15)),
        Booking(user_id=18,ticket_type_id=4,count=1,total_cost=50.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 18, 15, 30)),
        Booking(user_id=19,ticket_type_id=6,count=1,total_cost=35.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 19, 16, 45)),
        Booking(user_id=20,ticket_type_id=1,count=3,total_cost=135.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 28, 11, 20)),
        Booking(user_id=40,ticket_type_id=1,count=10,total_cost=450.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 29, 13, 10)),
        Booking(user_id=40,ticket_type_id=2,count=9,total_cost=1080.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 30, 15, 40)),
        Booking(user_id=40,ticket_type_id=3,count=7,total_cost=1050.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 20, 10, 0)),
        Booking(user_id=40,ticket_type_id=5,count=27,total_cost=540.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 21, 11, 15)),
        Booking(user_id=40,ticket_type_id=6,count=12,total_cost=420.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 22, 12, 30)),
        Booking(user_id=40,ticket_type_id=4,count=4,total_cost=200.00,state=Booking_state.CONFIRMED,created_time=datetime(2026, 8, 23, 13, 45))
    ]

    db.add_all(bookings)
    db.flush()
    print("Bookings Created")

# Create Event Visits for recommendation history
def create_event_visits(db: Session):

    event_visits = [
        Event_Visit(user_id=9,event_id=1,visit_count=5),
        Event_Visit(user_id=9,event_id=2,visit_count=2),
        Event_Visit(user_id=10,event_id=1,visit_count=4),
        Event_Visit(user_id=10,event_id=4,visit_count=2),
        Event_Visit(user_id=11,event_id=2,visit_count=6),
        Event_Visit(user_id=11,event_id=5,visit_count=1),
        Event_Visit(user_id=12,event_id=1,visit_count=3),
        Event_Visit(user_id=13,event_id=3,visit_count=5),
        Event_Visit(user_id=14,event_id=4,visit_count=6),
        Event_Visit(user_id=15,event_id=1,visit_count=2),
        Event_Visit(user_id=16,event_id=3,visit_count=4),
        Event_Visit(user_id=17,event_id=2,visit_count=3),
        Event_Visit(user_id=18,event_id=2,visit_count=5),
        Event_Visit(user_id=19,event_id=4,visit_count=3),
        Event_Visit(user_id=21,event_id=2,visit_count=3),
        Event_Visit(user_id=21,event_id=5,visit_count=4),
        Event_Visit(user_id=22,event_id=3,visit_count=5),
        Event_Visit(user_id=22,event_id=4,visit_count=1),
        Event_Visit(user_id=23,event_id=1,visit_count=2),
        Event_Visit(user_id=23,event_id=5,visit_count=5),
        Event_Visit(user_id=40,event_id=1,visit_count=9),
        Event_Visit(user_id=40,event_id=2,visit_count=5),
        Event_Visit(user_id=40,event_id=3,visit_count=7),
        Event_Visit(user_id=40,event_id=4,visit_count=4),
    ]

    db.add_all(event_visits)
    db.flush()
    print("Event Visits Created")

# Create Messages
def create_messages(db: Session):

    messages = [
        # Event 1: Rock Wave Summer Fest
        Message(event_id=1, theme="Ερώτηση για Parking", context="Υπάρχει διαθέσιμο parking στο ΟΑΚΑ; Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc sit amet placerat magna, in tempor libero. Maecenas placerat lectus vel malesuada luctus. Curabitur posuere mollis purus sed porttitor. In congue nisl eu neque rhoncus, eget euismod ligula elementum. Donec a nisl accumsan, ornare sem ut, consequat lectus. Fusce pretium sapien. ", created_time=datetime(2026, 8, 25, 10, 0)),
        
        # Event 2: AI & Tech Summit 2026
        Message(event_id=2, theme="Πρόγραμμα Ομιλιών", context="Ποια ώρα ξεκινάει η πρώτη ομιλία την πρώτη μέρα; Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc sit amet placerat magna, in tempor libero. Maecenas placerat lectus vel malesuada luctus. Curabitur posuere mollis purus sed porttitor. In congue nisl eu neque rhoncus, eget euismod ligula elementum. Donec a nisl accumsan, ornare sem ut, consequat lectus. Fusce pretium sapien. ", created_time=datetime(2026, 8, 26, 11, 30)),
        
        # Event 3: Patras City Marathon
        Message(event_id=3, theme="Παραλαβή Εξοπλισμού", context="Από πού μπορώ να παραλάβω το T-shirt μου; Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc sit amet placerat magna, in tempor libero. Maecenas placerat lectus vel malesuada luctus. Curabitur posuere mollis purus sed porttitor. In congue nisl eu neque rhoncus, eget euismod ligula elementum. Donec a nisl accumsan, ornare sem ut, consequat lectus. Fusce pretium sapien. ", created_time=datetime(2026, 8, 27, 9, 15)),
        
        # Event 4: Aegean Wine Tasting Night
        Message(event_id=4, theme="Αλλεργίες", context="Θα υπάρχουν επιλογές για vegans στην γευσιγνωσία; Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc sit amet placerat magna, in tempor libero. Maecenas placerat lectus vel malesuada luctus. Curabitur posuere mollis purus sed porttitor. In congue nisl eu neque rhoncus, eget euismod ligula elementum. Donec a nisl accumsan, ornare sem ut, consequat lectus. Fusce pretium sapien. ", created_time=datetime(2026, 8, 15, 14, 20)),
        
        # Event 1: Rock Wave Summer Fest (Άλλο ένα μήνυμα)
        Message(event_id=1, theme="Μεταφορά Εισιτηρίου", context="Μπορώ να μεταβιβάσω το VIP εισιτήριό μου σε φίλο; Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc sit amet placerat magna, in tempor libero. Maecenas placerat lectus vel malesuada luctus. Curabitur posuere mollis purus sed porttitor. In congue nisl eu neque rhoncus, eget euismod ligula elementum. Donec a nisl accumsan, ornare sem ut, consequat lectus. Fusce pretium sapien. ", created_time=datetime(2026, 8, 28, 16, 45)),
    ]
    db.add_all(messages)
    db.flush()
    print("Messages Created")

# Create User Message Status
def create_message_infos(db: Session):

    message_infos = [
        # Μήνυμα 1: Participant 12 -> Organizer 3 (Event 1)
        MessageInfo(message_id=1, user_id_send=12, user_id_recv=3, is_deleted_sender=True),
        
        # Μήνυμα 2: Participant 40 -> Organizer 4 (Event 2)
        MessageInfo(message_id=2, user_id_send=40, user_id_recv=4),
        
        # Μήνυμα 3: Participant 16 -> Organizer 3 (Event 3)
        MessageInfo(message_id=3, user_id_send=16, user_id_recv=3, is_readed_recver=True),
        
        # Μήνυμα 4: Organizer 4 -> Participant 14 (Event 4) - Εδώ ο διοργανωτής στέλνει στον συμμετέχοντα
        MessageInfo(message_id=4, user_id_send=4, user_id_recv=14),
        
        # Μήνυμα 5: Participant 20 -> Organizer 3 (Event 1)
        MessageInfo(message_id=5, user_id_send=20, user_id_recv=3, is_deleted_recver=True),
    ]

    db.add_all(message_infos)
    db.flush()
    print("User Messages has Infos")


if __name__ == "__main__":
    destroy_and_init_db()

    db = SessionLocal()

    try:

        print("\nStart Populating...\n")

        create_categories(db)
        create_users(db)
        create_events(db)
        create_events_categories(db)
        create_media(db)
        create_ticket_types(db)
        create_bookings(db)
        create_event_visits(db)
        create_messages(db)
        create_message_infos(db)

        db.commit()
        print("\nData Base Initialized!!!")

    except Exception as ex:

        print(f"Something bad happend with error: {ex}")
        print("Rollback Everything...")
        db.rollback()

    finally:
        db.close()

from sqlalchemy import String, ForeignKey, Boolean, text, Enum, DateTime, Numeric, CHAR, and_
from app.enums import *
from typing import Optional
from datetime import datetime
from decimal import Decimal
from sqlalchemy.dialects.mysql import INTEGER
from sqlalchemy.orm import relationship, DeclarativeBase, Mapped, mapped_column
from sqlalchemy.sql import func
from pprint import pprint


class Base(DeclarativeBase):

    # Take fields and values and make a Dictionary for nice Debuging
    def disp(self):
        format_out = {col.name: getattr(self, col.name, None) for col in self.__table__.columns}
        pprint(format_out, sort_dicts=False)


class Category(Base):
    __tablename__ = 'Category'

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)

    name: Mapped[str] = mapped_column(String(32), unique=True)
    description: Mapped[str | None] = mapped_column(String(256), server_default=text("NULL"))

    events: Mapped[list["Event"]] = relationship(
        back_populates="categories",
        secondary="Event_Category",
        primaryjoin="Category.id == Event_Category.category_id",
        secondaryjoin="Event_Category.event_id == Event.id"
    )

class User(Base):
    __tablename__ = "User"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)

    first_name: Mapped[str] = mapped_column(String(32))
    last_name: Mapped[str] = mapped_column(String(32))
    nick_name: Mapped[str] = mapped_column(String(32), unique=True) # Used in Login
    password: Mapped[str] = mapped_column(CHAR(60)) # Hashed with Salt
    email: Mapped[str] = mapped_column(String(64), unique=True) # No security
    phone: Mapped[str] = mapped_column(String(32), unique=True) # No security
    hashed_afm: Mapped[str] = mapped_column(CHAR(64), unique=True) # Hmac-Sha-256 Hashed
    afm: Mapped[str] = mapped_column(String(256)) # Encryption
    role: Mapped[User_role] = mapped_column(Enum(User_role, values_callable=lambda x: [i for i in x])) # values_callable: Take a list of Actuall String not the enum Names
    city: Mapped[str] = mapped_column(String(32))
    country: Mapped[str] = mapped_column(String(32))
    postal_code: Mapped[str] = mapped_column(String(256)) # Encryption
    address: Mapped[str] = mapped_column(String(256)) # Encryption
    cord_longitude: Mapped[Decimal] = mapped_column(Numeric(6, 3))
    cord_latitude: Mapped[Decimal] = mapped_column(Numeric(5, 3))
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())
    updated_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now(), onupdate=datetime.now)
    state: Mapped[User_state] = mapped_column(Enum(User_state, values_callable=lambda x: [i for i in x]), server_default=User_state.PENDING)

    own_events: Mapped[list["Event"]] = relationship(
        back_populates="owner",
        primaryjoin="User.id == Event.user_id"
    ) # ORGANIZER
    bookings: Mapped[list["Booking"]] = relationship(
        back_populates="user",
        primaryjoin="User.id == Booking.user_id"
    ) # ORGANIZER & PARTICIPANT
    event_visits: Mapped[list["Event_Visit"]] = relationship(
        back_populates="user",
        primaryjoin="User.id == Event_Visit.user_id"
    )
    send_message_infos: Mapped[list["MessageInfo"]] = relationship(
        back_populates="sender",
        primaryjoin="and_(MessageInfo.user_id_send == User.id, MessageInfo.is_deleted_sender == False)"
    )
    recv_message_infos: Mapped[list["MessageInfo"]] = relationship(
        back_populates="recver",
        primaryjoin="and_(MessageInfo.user_id_recv == User.id, MessageInfo.is_deleted_recver == False)"
    )

class Event(Base):
    __tablename__ = "Event"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("User.id"), primary_key=False)

    title: Mapped[str] = mapped_column(String(256))
    type: Mapped[str] = mapped_column(String(32))
    venue: Mapped[str] = mapped_column(String(32))
    address: Mapped[str] = mapped_column(String(32))
    city: Mapped[str] = mapped_column(String(32))
    country: Mapped[str] = mapped_column(String(32))
    cord_longitude: Mapped[Decimal] = mapped_column(Numeric(8, 5))
    cord_latitude: Mapped[Decimal] = mapped_column(Numeric(7, 5))
    start_time: Mapped[datetime] = mapped_column(DateTime())
    end_time: Mapped[datetime] = mapped_column(DateTime())
    capacity: Mapped[int] = mapped_column(INTEGER(unsigned=True))
    state: Mapped[Event_state] = mapped_column(Enum(Event_state, values_callable=lambda x: [i for i in x]), server_default=Event_state.DRAFT)
    description: Mapped[str | None] = mapped_column(String(3000), server_default=text("NULL"))
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())
    updated_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now(), onupdate=datetime.now)

    categories: Mapped[list["Category"]] = relationship(
        back_populates="events",
        secondary="Event_Category",
        primaryjoin="Event.id == Event_Category.event_id",
        secondaryjoin="Event_Category.category_id == Category.id"
    )
    owner: Mapped["User"] = relationship(
        back_populates="own_events",
        primaryjoin="User.id == Event.user_id"
    )
    medias: Mapped[list["Media"]] = relationship(
        back_populates="event",
        primaryjoin="Event.id == Media.event_id",
        cascade="all, delete-orphan"
    )
    ticket_types: Mapped[list["Ticket_Type"]] = relationship(
        back_populates="event",
        primaryjoin="Event.id == Ticket_Type.event_id",
        cascade="all, delete-orphan"
    )
    bookings: Mapped[list["Booking"]] = relationship(
        back_populates="event",
        secondary="Ticket_Type",
        primaryjoin="Event.id == Ticket_Type.event_id",
        secondaryjoin="Ticket_Type.id == Booking.ticket_type_id",
        viewonly=True,
        sync_backref=False
    )
    visits: Mapped[list["Event_Visit"]] = relationship(
        back_populates="event",
        primaryjoin="Event.id == Event_Visit.event_id",
        cascade="all, delete-orphan"
    )
    messages: Mapped[list["Message"]] = relationship(
        back_populates="event",
        primaryjoin="Message.event_id == Event.id"
    )

class Media(Base):
    __tablename__ = "Media"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Event.id", ondelete="CASCADE"))

    type: Mapped[Media_type] = mapped_column(Enum(Media_type, values_callable=lambda x: [i for i in x]))
    name: Mapped[str | None] = mapped_column(String(32), server_default=text("NULL"))
    url: Mapped[str] = mapped_column(String(128), unique=True)
    is_teaser: Mapped[bool] = mapped_column(Boolean())
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())
    updated_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now(), onupdate=datetime.now)

    event: Mapped["Event"] = relationship(
        back_populates="medias",
        primaryjoin="Media.event_id == Event.id"
    )

class Event_Category(Base):
    __tablename__ = "Event_Category"

    event_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Event.id"), primary_key=True)
    category_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Category.id"), primary_key=True)

class Ticket_Type(Base):
    __tablename__ = "Ticket_Type"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Event.id", ondelete="CASCADE"))

    name: Mapped[str] = mapped_column(String(32))
    price: Mapped[Decimal] = mapped_column(Numeric(6,2))
    quantity: Mapped[int] = mapped_column(INTEGER(unsigned=True))
    available: Mapped[int] = mapped_column(INTEGER(unsigned=True))
    description: Mapped[str | None] = mapped_column(String(256), server_default=text("NULL"))
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())
    updated_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now(), onupdate=datetime.now)

    event: Mapped["Event"] = relationship(
        back_populates="ticket_types",
        primaryjoin="Ticket_Type.event_id == Event.id"
    )
    bookings: Mapped[list["Booking"]] = relationship(
        back_populates="ticket_type",
        primaryjoin="Ticket_Type.id == Booking.ticket_type_id"
    )

class Booking(Base):
    __tablename__ = "Booking"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("User.id"))
    ticket_type_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Ticket_Type.id"))

    count: Mapped[int] = mapped_column(INTEGER(unsigned=True))
    total_cost: Mapped[Decimal] = mapped_column(Numeric(6,2))
    state: Mapped[Booking_state] = mapped_column(Enum(Booking_state, values_callable=lambda x: [i for i in x]), server_default=Booking_state.CONFIRMED)
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())

    user: Mapped["User"] = relationship(
        back_populates="bookings",
        primaryjoin="Booking.user_id == User.id"
    )
    ticket_type: Mapped["Ticket_Type"] = relationship(
        back_populates="bookings",
        primaryjoin="Booking.ticket_type_id == Ticket_Type.id"
    )
    event: Mapped["Event"] = relationship(
        back_populates="bookings",
        secondary="Ticket_Type",
        primaryjoin="Booking.ticket_type_id == Ticket_Type.id",
        secondaryjoin="Ticket_Type.event_id == Event.id",
        viewonly=True,
        sync_backref=False
    )

class Event_Visit(Base):
    __tablename__ = "Event_Visit"

    user_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("User.id"), primary_key=True)
    event_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Event.id"), primary_key=True)

    visit_count: Mapped[int] = mapped_column(INTEGER(unsigned=True), server_default=text("1"))
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())
    updated_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now(), onupdate=datetime.now)

    user: Mapped["User"] = relationship(
        back_populates="event_visits",
        primaryjoin="Event_Visit.user_id == User.id"
    )
    event: Mapped["Event"] = relationship(
        back_populates="visits",
        primaryjoin="Event_Visit.event_id == Event.id"
    )

class Message(Base):
    __tablename__ = "Message"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Event.id"))

    theme: Mapped[str | None] = mapped_column(String(64), server_default=text("NULL"))
    context: Mapped[str] = mapped_column(String(3000))
    created_time: Mapped[datetime] = mapped_column(DateTime(), server_default=func.now())

    infos: Mapped[list["MessageInfo"]] = relationship(
        back_populates="message",
        primaryjoin="Message.id == MessageInfo.message_id"
    )
    event: Mapped["Event"] = relationship(
        back_populates="messages",
        primaryjoin="Message.event_id == Event.id"
    )


class MessageInfo(Base):
    __tablename__ = "MessageInfo"

    id: Mapped[int] = mapped_column(INTEGER(unsigned=True), primary_key=True, autoincrement=True)

    message_id: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("Message.id"))
    user_id_send: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("User.id"))
    user_id_recv: Mapped[int] = mapped_column(INTEGER(unsigned=True), ForeignKey("User.id"))

    is_readed_recver: Mapped[bool] = mapped_column(Boolean(), server_default=text("0"))
    is_deleted_sender: Mapped[bool] = mapped_column(Boolean(), server_default=text("0"))
    is_deleted_recver: Mapped[bool] = mapped_column(Boolean(), server_default=text("0"))

    message: Mapped["Message"] = relationship(
        back_populates="infos",
        primaryjoin="Message.id == MessageInfo.message_id"
    )

    sender: Mapped["User"] = relationship(
        back_populates="send_message_infos",
        primaryjoin="and_(MessageInfo.user_id_send == User.id, MessageInfo.is_deleted_sender == False)"
    )

    recver: Mapped["User"] = relationship(
        back_populates="recv_message_infos",
        primaryjoin="and_(MessageInfo.user_id_recv == User.id, MessageInfo.is_deleted_recver == False)"
    )


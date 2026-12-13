CREATE TABLE PERSON(
    Person_id INT AUTO_INCREMENT PRIMARY KEY,
    Fname varchar(50),
    Lname varchar(50),
    Email varchar(100) UNIQUE,
    Phone varchar(12) UNIQUE,
    Created_at varchar(50)
);

CREATE TABLE GUEST(
    Person_id INT PRIMARY KEY, 
    Birthday DATE,
    Notes varchar(500),
    Booker_id INT UNIQUE AUTO_INCREMENT,
    FOREIGN KEY (Person_id) REFERENCES PERSON(Person_id)
);

CREATE TABLE PROMOTER(
    Person_id INT, 
    Alias varchar(50),
    Promoter_id AUTO_INCREMENT INT,
    FOREIGN KEY (Person_id) REFERENCES PERSON(Person_id),
    PRIMARY KEY(Promoter_id)
);

CREATE TABLE VENUE(
    Venue_id INT AUTO_INCREMENT PRIMARY KEY, 
    Address varchar(100),
    Capacity INT, 
    Venue_name varchar(50)
);


CREATE TABLE STAFF(
    Staff_id INT AUTO_INCREMENT PRIMARY KEY,
    Hire_date DATE, 
    Person_id INT, 
    Venue_id INT, 
    FOREIGN KEY (Person_id) REFERENCES PERSON(Person_id),
    FOREIGN KEY (Venue_id) REFERENCES VENUE(Venue_id)
);

CREATE TABLE `ADMIN`(
    Staff_id INT PRIMARY KEY, 
    Admin_level INT,
    FOREIGN KEY (Staff_id) REFERENCES STAFF(Staff_id)
);

CREATE TABLE DOOR_STAFF(
    Staff_id INT PRIMARY KEY,
    FOREIGN KEY (Staff_id) REFERENCES STAFF(Staff_id)
);

-- TODO: contract update
CREATE TABLE `EVENT`(
    Event_id INT AUTO_INCREMENT PRIMARY KEY,
    Event_name varchar(50),
    Event_date DATE,
    -- PROVISIONAL genre codes: 1 Rap, 2 EDM, 3 House, 4 R&B.
    -- Confirm with Sajan before treating these labels as final.
    Event_type INT,
    Staff_id INT,
    Venue_id INT,
    -- NEW columns. NULL preserves unknown values in events that already exist in the database.
    -- API requires these values when creating or updating an event.
    Start_time TIME NULL,
    -- 0 Canceled, 1 Scheduled, 2 Active, 3 Completed. No automatic transitions.
    Status INT NULL,
    -- No event Capacity column: capacity belongs to VENUE.Capacity only.
    FOREIGN KEY (Staff_id) REFERENCES `ADMIN`(Staff_id),
    FOREIGN KEY (Venue_id) REFERENCES VENUE(Venue_id)
);

CREATE TABLE ATTENDANCE(
    Attendance_id INT AUTO_INCREMENT PRIMARY KEY, 
    Check_in_time DATETIME, 
    Group_size INT, 
    Event_id INT, 
    Person_id INT, 
    FOREIGN KEY (Event_id) REFERENCES `EVENT`(Event_id), 
    FOREIGN KEY (Person_id) REFERENCES GUEST(Person_id)
);

CREATE TABLE PROMOTER_COMPANY(
    Company_id INT AUTO_INCREMENT PRIMARY KEY,
    Company_name varchar(50),
    Company_phone varchar(12),
    Booker_id INT UNIQUE
);

CREATE TABLE VENUE_TABLE(
    Venue_id INT, 
    Table_no INT, 
    Section INT, 
    Seats INT, 
    PRIMARY KEY (Venue_id, Table_no),
    FOREIGN KEY (Venue_id) REFERENCES Venue(Venue_id)
);

CREATE TABLE GUESTLIST(
    Entry_id INT AUTO_INCREMENT PRIMARY KEY, 
    Date_added DATE, 
    -- PROVISIONAL guestlist codes: 0 Cancelled, 1 Registered.
    -- These are independent of EVENT status. Existing values are not rewritten.
    `Status` INT, 
    Promoter_id INT, 
    Person_id INT, 
    Event_id INT,
    -- Prevent the same guest being registered twice for one event.
    CONSTRAINT uq_guestlist_person_event UNIQUE (Person_id, Event_id),
    FOREIGN KEY (Person_id) REFERENCES GUEST(Person_id),
    FOREIGN KEY (Promoter_id) REFERENCES PROMOTER(Promoter_id),
    FOREIGN KEY (Event_id) REFERENCES `EVENT`(Event_id)
);

CREATE TABLE CONVERSION(
    Entry_id INT, 
    Attendance_id INT,
    PRIMARY KEY (Entry_id, Attendance_id),
    FOREIGN KEY (Entry_id) REFERENCES GUESTLIST(Entry_id),
    FOREIGN KEY (Attendance_id) REFERENCES ATTENDANCE(Attendance_id)
);

CREATE TABLE RESERVATION(
    Reservation_id INT AUTO_INCREMENT PRIMARY KEY,
    Party_size INT,
    `Status` INT,
    Table_no INT,
    Venue_id INT,
    Event_id INT,
    Guest_bid INT,
    Promoter_bid INT,
    PCompany_bid INT,
    FOREIGN KEY (Venue_id, Table_no) REFERENCES VENUE_TABLE(Venue_id, Table_no),
    FOREIGN KEY (Event_id) REFERENCES `EVENT`(Event_id),
    FOREIGN KEY (Guest_bid) REFERENCES GUEST(Booker_id),
    FOREIGN KEY (Promoter_bid) REFERENCES PROMOTER(Promoter_id),
    FOREIGN KEY (PCompany_bid) REFERENCES PROMOTER_COMPANY(Booker_id)
);

CREATE TABLE USER_ACCOUNT (
    Person_id INT PRIMARY KEY,
    Pass_hash VARCHAR(255) NOT NULL,
    Is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (Person_id) REFERENCES PERSON(Person_id)
)
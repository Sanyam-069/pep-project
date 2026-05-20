# CineBook Pro 🎬

CineBook Pro is a premium movie ticket booking web application that provides a seamless and interactive experience for users to browse movies, select seats, and book tickets. It also includes an Admin Portal to track and manage bookings.

## Features

- **Location Detection**: Built-in location module to detect or select your city.
- **Movie Selection**: Browse currently showing movies with search capabilities.
- **Seat Booking**: Interactive seat layout with multiple tiers (VIP Recliner, Premium Club, Executive Classic).
- **Auto-Suggest Seats**: Quick selection for 1, 2, 3, or 4 seats.
- **Booking Slip**: Generates a PDF booking slip for users upon successful booking.
- **Admin Portal**: A dedicated admin section to track total movies, bookings, revenue, and filter booking history.

## Technologies Used

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Libraries**:
  - [jsPDF](https://github.com/parallax/jsPDF) for PDF generation
  - [html2canvas](https://html2canvas.hertzen.com/) for capturing the booking slip
  - FontAwesome for icons
  - Google Fonts (Inter)

## Getting Started

You can run this project locally using either Docker or any local web server.

### Option 1: Using Docker (Recommended)

1. Ensure you have [Docker](https://www.docker.com/) and Docker Compose installed.
2. Open a terminal in the project directory.
3. Run the following command:
   ```bash
   docker-compose up -d
   ```
4. Open your web browser and navigate to `http://localhost:8080`.

### Option 2: Using a Local Web Server

Since this is a static website, you can use any local web server to serve the files.

- **Using Python:**
  ```bash
  python -m http.server 8000
  ```
  Then visit `http://localhost:8000`.

- **Using Node.js (http-server):**
  ```bash
  npx http-server
  ```
  Then visit the URL provided in your terminal.

- Alternatively, you can simply open `index.html` directly in your browser (though some JS features like PDF generation might work best through a web server).

## Admin Access

To access the Admin Portal, click on the **Admin** button in the header. Use one of the following hint credentials to log in:

- **Username**: `admin` | **Password**: `12345`
- **Username**: `manager` | **Password**: `manager123`
- **Username**: `john` | **Password**: `john@123`
- **Username**: `sarah` | **Password**: `sarah@456`

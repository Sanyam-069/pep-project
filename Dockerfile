# Step 1: Use the official lightweight Nginx image from Docker Hub
FROM nginx:alpine

# Step 2: Copy the static website files into the default Nginx public folder
COPY index.html /usr/share/nginx/html/
COPY style.css /usr/share/nginx/html/
COPY script.js /usr/share/nginx/html/

# Step 3: Expose port 80 to allow external access to the web server
EXPOSE 80

# Step 4: The default command of the Nginx image starts the server automatically

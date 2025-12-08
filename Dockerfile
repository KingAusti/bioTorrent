FROM node:18-slim

# Install OpenVPN and build dependencies
RUN apt-get update && apt-get install -y \
    openvpn \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy application files
COPY . .

# Create directories for volumes
RUN mkdir -p downloads config

# Add labels for Docker Hub
LABEL maintainer="bioTorrent"
LABEL description="A simple torrent search and download app with VPN support"
LABEL version="1.0.0"

# Expose port (can be overridden via PORT env var)
EXPOSE 3000

# Use PORT environment variable with default
ENV PORT=3000

# Start command
CMD ["npm", "start"]


# REC Rewa Digital Notice Board — Production Deployment Guide (AWS EC2 via GitHub)

Target Stack: **Ubuntu 22.04 / 24.04 LTS on AWS EC2**, **Node.js 20 LTS**, **PM2**, **Nginx**, and **MongoDB Atlas**.

---

## 1. Prerequisites

- AWS EC2 instance (Ubuntu 22.04 or 24.04 LTS, e.g. `t3.micro` or `t3.small`).
- EC2 Security Group Inbound Rules:
  - `22` (SSH) — restricted to your IP.
  - `80` (HTTP) — `0.0.0.0/0`.
  - `443` (HTTPS) — `0.0.0.0/0`.
- MongoDB Atlas Network Access: allow your EC2 Elastic IP (or VPC peering).
- GitHub repository containing this codebase (`.env` files are excluded by `.gitignore`).

---

## 2. Server Setup on Ubuntu EC2

SSH into your EC2 instance and install Node.js 20 LTS, Nginx, Git, and PM2:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v20.x.x

# Install PM2 globally
sudo npm install -g pm2
```

---

## 3. Clone from GitHub, Configure `.env`, and Build

```bash
sudo mkdir -p /var/www/rec-rewa-notice-board
sudo chown -R $USER:$USER /var/www/rec-rewa-notice-board
git clone https://github.com/<your-username>/<your-repo>.git /var/www/rec-rewa-notice-board
cd /var/www/rec-rewa-notice-board

# Install dependencies
npm ci || npm install

# Create production environment file (never commit this file)
cp .env.example .env
nano .env
```

Set these values in `.env` on the EC2 server:
- `NODE_ENV=production`
- `PORT=5000`
- `JWT_SECRET=<generate with: openssl rand -hex 64>`
- `JWT_EXPIRES_IN=7d`
- `MONGODB_URI=<your rotated MongoDB Atlas SRV connection string>`
- `MONGODB_CLUSTER_NAME=RECnoticeboard`
- `MONGODB_DB_NAME=rec_rewa_notice_board`
- `CORS_ORIGIN=https://your-domain.com` (leave empty if frontend & backend share the exact same Nginx domain)
- `VITE_API_URL=/api`

> **Attachments (BasePic):** Image and PDF notice attachments are hosted externally on [BasePic](https://basepic.com/) (no additional API keys, S3 bucket, Cloudinary, or local `UPLOAD_DIR` required). MongoDB stores only attachment URLs and metadata (`attachmentType`, `attachmentUrl`, `attachmentName`, `attachmentProvider: "basepic"`).

Build frontend & backend production bundles:

```bash
npm run build
```

---

## 4. Start Application with PM2

```bash
mkdir -p logs
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
# Run the sudo command printed by `pm2 startup` to auto-start on reboot
```

Verify backend & MongoDB connectivity locally on EC2:

```bash
curl -s http://127.0.0.1:5000/api/health
```

---

## 5. Configure Nginx Reverse Proxy & HTTPS (Certbot)

```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/rec-notice-board
sudo nano /etc/nginx/sites-available/rec-notice-board
# Update server_name with your domain or EC2 public IP

sudo ln -sf /etc/nginx/sites-available/rec-notice-board /etc/nginx/sites-enabled/rec-notice-board
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Optional free SSL with Let's Encrypt (once your domain DNS A-record points to the EC2 IP):

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

---

## 6. Deploying Updates from GitHub

```bash
cd /var/www/rec-rewa-notice-board
git pull origin main
npm install
npm run build
pm2 reload rec-rewa-notice-board
```

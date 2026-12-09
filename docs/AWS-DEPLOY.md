# Deploy GymNest on AWS

Any region works. Pick the one nearest your gym (for example `us-east-1`, `us-west-2`, `eu-west-2`, `ap-south-1`).

## 1. Web app (static): S3 + CloudFront
```bash
cd web && npm ci && npm run build
aws s3 mb s3://gymnest-web-<unique>
aws s3 sync dist/ s3://gymnest-web-<unique>/ --delete
# sw.js and config.js must never be cached:
aws s3 cp dist/sw.js s3://gymnest-web-<unique>/sw.js --cache-control no-cache
aws s3 cp dist/config.js s3://gymnest-web-<unique>/config.js --cache-control no-cache
```
Create a CloudFront distribution with the bucket as origin (Origin Access Control), default root `index.html`, and an ACM certificate for your domain. HTTPS is required for installing the app and for the camera.

## 2. Team API (optional): ECS Fargate + EFS
```bash
cd backend
aws ecr create-repository --repository-name gymnest-api
docker build -t gymnest-api .
docker tag gymnest-api:latest <acct>.dkr.ecr.<region>.amazonaws.com/gymnest-api:latest
aws ecr get-login-password | docker login --username AWS --password-stdin <acct>.dkr.ecr.<region>.amazonaws.com
docker push <acct>.dkr.ecr.<region>.amazonaws.com/gymnest-api:latest
```
Service settings: port **8081**, health check `/api/health`, environment:
- `GYMNEST_API_KEY`: a long random secret (keep it in Secrets Manager)
- `CORS_ORIGINS`: your web URL, e.g. `https://app.your-gym.com`
- `GYMNEST_DATA_DIR`: a persistent EFS path, e.g. `/data`

**Smaller and cheaper:** one `t4g.small` EC2 instance running `docker compose up -d` behind Caddy or an ALB for HTTPS.

## 3. Connect them
Edit `config.js` in the bucket: `window.GYMNEST_CONFIG = { apiUrl: "https://<api-domain>" };`. Staff enter the API key once in **Settings → Server sync**.

## Costs and hardening
- Typical small gym: about $10–30/month
- Turn on S3/EFS encryption, CloudWatch alarms on `/api/health` and AWS Backup for EFS

**AWS deployment add-on buyers:** reply to your Gumroad receipt with your AWS region and domain. It's done within 3 business days.

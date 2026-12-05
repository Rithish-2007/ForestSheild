# ForestShield AWS Deployment Guide

## Prerequisites
- AWS CLI configured (`aws configure`)
- AWS SAM CLI (`sam --version`)
- Python 3.12 runtime layer containing `forestshield_geo` dependencies

## Deploy Infrastructure
```bash
sam build --template-file infra/aws/template.yaml
sam deploy --guided --stack-name forestshield-prod
```

## Notes on Large Raster Processing
Per Section 9 & Section 17 of the PRD:
- AWS Lambda memory scales up to 10,240 MB (`MemorySize: 3008` default here).
- For multi-scene 10m Sentinel-2 GeoTIFF tiles exceeding Lambda memory limits, partition the bounding box into 1024x1024 spatial chunks via a Step Functions `Map` state or offload to Amazon SageMaker Processing Jobs.

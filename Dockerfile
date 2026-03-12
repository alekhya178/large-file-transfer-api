# Step 1: Use a Node.js image
FROM node:18

# Step 2: Create a folder for our app
WORKDIR /app

# Step 3: Copy our "Ingredient List" and install them
COPY package*.json ./
RUN npm install

# Step 4: Copy all our code
COPY . .

# Step 5: Build the TypeScript code (we'll set this up in package.json later)
RUN npm run build

# Step 6: Open the door (Port 3000)
EXPOSE 3000

# Step 7: Start the app
CMD ["npm", "start"]
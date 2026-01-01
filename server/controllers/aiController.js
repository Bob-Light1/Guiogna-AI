import OpenAI from "openai"; 
import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";
import dotenv from "dotenv";
import axios from 'axios';
import {v2 as cloudinary } from 'cloudinary'


dotenv.config();


const AI = new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});


export const generateArticle = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { prompt, length } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        if (plan !== 'premium' && free_usage >= 10) {
            return res.json({ success: false, message: "Limit reached. Upgrade to continue" });
        }

        const aiResponse = await AI.chat.completions.create({
            model: "gemini-2.5-flash",
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            temperature: 0.7,
            max_tokens: length,
        });

        const content = aiResponse.choices?.[0]?.message?.content || "Aucune réponse générée.";

        await sql`
            INSERT INTO creations (user_id, prompt, content, type)
            VALUES (${userId}, ${prompt}, ${content}, 'article')
        `;

        if (plan !== 'premium') {
            await clerkClient.users.updateUserMetadata(userId, {
                privateMetadata: {
                    free_usage: free_usage + 1,
                },
            });
        }

        res.json({ success: true, content });

    } catch (error) {
        console.error(error);
        res.json({ success: false, message: error.message });
    }
};


export const generateBlogTitle = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { prompt } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        if (plan !== 'premium' && free_usage >= 10) {
            return res.json({ success: false, message: "Limit reached. Upgrade to continue" });
        }

        const aiResponse = await AI.chat.completions.create({
            model: "gemini-2.5-flash",
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            temperature: 0.7,
            max_tokens: 100,
        });

        const content = aiResponse.choices?.[0]?.message?.content || "Aucune réponse générée.";

        await sql`
            INSERT INTO creations (user_id, prompt, content, type)
            VALUES (${userId}, ${prompt}, ${content}, 'blog-title')
        `;

        if (plan !== 'premium') {
            await clerkClient.users.updateUserMetadata(userId, {
                privateMetadata: {
                    free_usage: free_usage + 1,
                },
            });
        }

        res.json({ success: true, content });

    } catch (error) {
        console.error(error);
        res.json({ success: false, message: error.message });
    }
};


export const generateImage = async (req, res) => {
    try {
      const { userId } = req.auth();
      const { prompt, publish } = req.body;
      const plan = req.plan;
  
      if (plan !== 'premium') {
        return res.json({
          success: false,
          message: "This feature is only available for premium subscriptions",
        });
      }
  
      const replicateRes = await axios.post(
        'https://api.replicate.com/v1/predictions',
        {
          version: 'aa0ab7311bdf4aa1a6e8ad678b6d3e058768f8bdfce5c0490c8a6e6f3d0c89fd',
          input: { prompt },
        },
        {
          headers: {
            Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
            'Content-Type': 'application/json',
          },
        }
      );
  
      const prediction = replicateRes.data;
      let output = null;
      let status = prediction.status;
  
      while (!output || status !== 'succeeded') {
        const pollRes = await axios.get(
          `https://api.replicate.com/v1/predictions/${prediction.id}`,
          {
            headers: {
              Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
            },
          }
        );
  
        output = pollRes.data.output;
        status = pollRes.data.status;
  
        if (status === 'failed') throw new Error('Échec de génération');
        if (status !== 'succeeded') await new Promise((r) => setTimeout(r, 1500));
      }
  
      const imageUrl = output[0];
  
      // Télécharger puis convertir en base64 (optionnel, sinon upload direct)
      const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer' });
      const base64Image = `data:image/png;base64,${Buffer.from(imgRes.data, 'binary').toString('base64')}`;
      const { secure_url } = await cloudinary.uploader.upload(base64Image);
  
      await sql`
        INSERT INTO creations (user_id, prompt, content, type, publish)
        VALUES (${userId}, ${prompt}, ${secure_url}, 'image', ${publish ?? false})
      `;
  
      res.json({ success: true, content: secure_url });
    } catch (error) {
      console.error(error);
      res.json({ success: false, message: error.message });
    }
  };

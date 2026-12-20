import joblib
import pandas as pd
from pydantic import BaseModel
from fastapi import FastAPI
model=joblib.load("Mental_Health_Score_Model.pkl")
app=FastAPI()

class studentData(BaseModel):
    Age                     :int  
    Gender                  :str
    Country                 :str
    Academic_Level          :str 
    Most_Used_Platform      :str    
    Purpose_Of_Use          :str 
    Avg_Daily_Usage_Hours   :float   
    Daily_Unlocks           :int  
    Study_Hours             :float
    Physical_Activity_Hours :float   
    Sleep_Hours_Per_Night   :float   
    Stress_Level            :str  


@app.get('/')
def greet():
    return{"welcome to sarbjot singh project"}

@app.post('/predict')
def predict(data: studentData):
   pass
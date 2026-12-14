import PF from 'pathfinding'
import {onLand} from './world.js'

const ox=150,oz=65,width=301,height=216
export function planner(obstacles){
 let grid
 function createGrid(){
   grid=new PF.Grid(width,height)
   for(let j=0;j<height;j++)for(let i=0;i<width;i++){
     const x=i-ox,z=j-oz
     if(!onLand(x-1,z-1)||!onLand(x+1,z+1)||!onLand(x-1,z+1)||!onLand(x+1,z-1))grid.setWalkableAt(i,j,false)
   }
   for(const o of obstacles){
     let r=o.r+.78
     for(let x=Math.floor(o.x-r);x<=o.x+r;x++)for(let z=Math.floor(o.z-r);z<=o.z+r;z++){
       if((x-o.x)**2+(z-o.z)**2<r*r&&grid.isInside(x+ox,z+oz))grid.setWalkableAt(x+ox,z+oz,false)
     }
   }
 }
 function nearby(p){
   let best=Infinity,result
   for(let x=Math.round(p.x)-4;x<=p.x+4;x++)for(let z=Math.round(p.z)-4;z<=p.z+4;z++){
     let d=(x-p.x)**2+(z-p.z)**2
     if(d<best&&grid.isWalkableAt(x+ox,z+oz)){best=d;result=[x+ox,z+oz]}
   }
   return result
 }
 return function route(start,end){
   if(!grid)createGrid()
   const a=nearby(start),b=nearby(end)
   if(!a||!b)return []
   const finder=new PF.AStarFinder({diagonalMovement:PF.DiagonalMovement.OnlyWhenNoObstacles})
   const path=finder.findPath(...a,...b,grid.clone())
   return path.length?PF.Util.smoothenPath(grid,path).map(([x,z])=>({x:x-ox,z:z-oz})):[]
 }
}

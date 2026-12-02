import {products as seedProducts} from '../catalog.mjs';

export default function handler(_request, response) {
  response.setHeader('Cache-Control', 'public, max-age=300');
  response.status(200).json({products: seedProducts.map(([id,name,category,shade,tone,finish,price,color,description]) => ({id,name,category,shade,tone,finish,price,color,description}))});
}

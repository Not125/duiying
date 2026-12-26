import unittest,tempfile
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
import main
class LocalTest(unittest.TestCase):
 def test_records(self):
  with tempfile.TemporaryDirectory() as d,patch.object(main,'ROOT',Path(d)):
   c=TestClient(main.app);r=c.post('/api/records',json={'table':'sessions','op':'insert','data':{'venting_text':'中文'}}).json()[0];self.assertEqual(r['venting_text'],'中文');self.assertEqual(c.post('/api/records',json={'table':'sessions','op':'select'}).json()[0]['id'],r['id'])
 def test_poem(self):
  with patch.object(main,'call',return_value=(' {"reply":"你好","strategy":"R2","risk":"none","content_id":"L01","placement":"after"}', 'mock')):
   c=TestClient(main.app);self.assertIn('坐看云起时',c.post('/api/reply',json={'latest_vent':'独处'}).json()['content']);self.assertEqual(c.post('/api/reply',json={'latest_vent':'独处','allow_literature':False}).json()['content'],'你好')
 def test_risk(self):
  self.assertTrue(TestClient(main.app).post('/api/reply',json={'latest_vent':'不想活'}).json()['safety'])
if __name__=='__main__':unittest.main()

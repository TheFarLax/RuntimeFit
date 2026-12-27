"""Host-side contract logic test doubles. NOT GenVM or live consensus tests."""
import importlib.util
import pathlib
import sys
import types
import unittest
import json

class UserError(Exception):
    pass

class Address:
    def __init__(self,n):
        self.as_int=n
        self.as_hex='0x'+format(n,'040x')

class Return:
    def __init__(self,data):
        self.calldata=data

def run_nondet(lead, validate):
    candidate=lead()
    if not validate(Return(candidate)):
        raise UserError('Mock validator rejected leader')
    return candidate

def exec_prompt(*args, **kwargs):
    return {"label": next(responses)}

gl=types.ModuleType('genlayer')
gl.Address=Address
gl.message=types.SimpleNamespace(sender_address=Address(1))
gl.contract=types.SimpleNamespace(Contract=object)
gl.public=types.SimpleNamespace(view=lambda f:f,write=lambda f:f)
gl.vm=types.SimpleNamespace(Return=Return,UserError=UserError,run_nondet=run_nondet)
gl.nondet=types.SimpleNamespace(exec_prompt=exec_prompt)
storage=types.ModuleType('genlayer.storage')
storage.TreeMap=dict
sys.modules['genlayer']=gl
sys.modules['genlayer.storage']=storage
path=next((pathlib.Path(__file__).resolve().parents[1]/'contracts').glob('*.py'))
spec=importlib.util.spec_from_file_location('subject',path)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
runtime=path.stem=='runtimefit'
Cls=module.RuntimeFit if runtime else module.NoticeBridge
responses=iter([])
PUBLISH='publish_policy' if runtime else 'register_notice'
SUBMIT='submit_release' if runtime else 'submit_translation'
REVIEW='evaluate_release' if runtime else 'review_translation'
APPROVE='approve_release' if runtime else 'approve_translation'
GET='get_review' if runtime else 'get_translation'
GOOD='supported' if runtime else 'match'
BAD='conflict' if runtime else 'changed'
UNCERTAIN='unknown' if runtime else 'uncertain'

def who(n):
    gl.message.sender_address=Address(n)

class Logic(unittest.TestCase):
    def setUp(self):
        self.c=Cls()
        self.c.policies={} if runtime else None
        self.c.reviews={} if runtime else None
        self.c.notices={} if not runtime else None
        self.c.translations={} if not runtime else None
        who(1)
        self.publish(2)
        who(2)
        self.submit()
        who(1)
    def publish(self, other, key='policy'):
        args=[key,Address(other),json.dumps(['A requirement'])]
        if not runtime:
            args.insert(2,'en')
        getattr(self.c,PUBLISH)(*args)
    def submit(self, key='case'):
        args=[key,'policy','a'*40 if runtime else 'es',json.dumps(['An excerpt'])]
        getattr(self.c,SUBMIT)(*args)
    def state(self):
        return json.loads(getattr(self.c,GET)('case'))['state']
    def evaluate(self,*labels):
        global responses
        responses=iter(labels)
        getattr(self.c,REVIEW)('case')
    def approve(self):
        getattr(self.c,APPROVE)('case')
    def test_distinct_participants(self):
        with self.assertRaises(UserError):
            self.publish(1,'self')
    def test_immutable_policy(self):
        with self.assertRaises(UserError):
            self.publish(2)
    def test_non_submitter(self):
        with self.assertRaises(UserError):
            self.submit('another')
    def test_duplicate_case(self):
        who(2)
        with self.assertRaises(UserError):
            self.submit()
    def test_non_owner_review(self):
        who(2)
        with self.assertRaises(UserError):
            self.evaluate(GOOD,GOOD)
    def test_disagreement_keeps_pending(self):
        with self.assertRaises(UserError):
            self.evaluate(GOOD,BAD)
        self.assertEqual(self.state(),'pending')
    def test_bad_blocks_approval(self):
        self.evaluate(BAD,BAD)
        self.assertEqual(self.state(),'blocked' if runtime else 'needs_revision')
        with self.assertRaises(UserError):
            self.approve()
    def test_uncertainty_blocks_approval(self):
        self.evaluate(UNCERTAIN,UNCERTAIN)
        self.assertEqual(self.state(),'needs_evidence' if runtime else 'needs_review')
        with self.assertRaises(UserError):
            self.approve()
    def test_positive_and_owner_approval(self):
        self.evaluate(GOOD,GOOD)
        self.assertEqual(self.state(),'eligible')
        who(2)
        with self.assertRaises(UserError):
            self.approve()
        who(1)
        self.approve()
        self.assertEqual(self.state(),'approved')
        with self.assertRaises(UserError):
            self.evaluate(GOOD,GOOD)
    def test_invalid_result_blocks_review(self):
        with self.assertRaises(UserError):
            self.evaluate('fake')
        self.assertEqual(self.state(),'pending')

if __name__=='__main__':
    unittest.main()
